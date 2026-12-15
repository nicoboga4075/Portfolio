#!/usr/bin/env bats
# Bats tests of the git hook .githooks/pre-commit: the lockfile checked with npm 10 when the commit changes package.json or package-lock.json, then npm run lint outside Claude Code; npx and npm are stand-ins that record their call
load helpers

setup() {
    setup_repo
    unset CLAUDECODE
    export CALLS="$BATS_TEST_TMPDIR/calls"
    touch "$CALLS"
    # npx keeps the package.json it is run on and fails with a message when NPX_FAILS is set, npm fails when NPM_FAILS is set
    cat > "$BATS_TEST_TMPDIR/bin/npx" <<'STUB'
#!/usr/bin/env bash
echo "npx $*" >> "$CALLS"
cp package.json "$CALLS.package.json"
[ -f package-lock.json ] || exit 2
[ -z "${NPX_FAILS:-}" ] || { echo 'Missing: left-pad from lock file'; exit 1; }
STUB
    cat > "$BATS_TEST_TMPDIR/bin/npm" <<'STUB'
#!/usr/bin/env bash
echo "npm $*" >> "$CALLS"
[ -z "${NPM_FAILS:-}" ]
STUB
    chmod +x "$BATS_TEST_TMPDIR/bin/npx" "$BATS_TEST_TMPDIR/bin/npm"
}

change() {
    printf '{ "name": "%s" }\n' "$2" > "$1"
    git add "$1"
}

@test "pre-commit only lints a commit that leaves the npm files alone" {
    change other.json other
    run sh "$REPO_ROOT/.githooks/pre-commit"
    assert_success
    assert_equal "$(cat "$CALLS")" 'npm run lint'
}

@test "pre-commit checks the lockfile with npm 10, then lints, when package.json or package-lock.json changes" {
    for file in package.json package-lock.json; do
        : > "$CALLS"
        change "$file" staged
        run sh "$REPO_ROOT/.githooks/pre-commit"
        assert_success
        assert_equal "$(cat "$CALLS")" "npx --yes npm@10 ci --dry-run --ignore-scripts
npm run lint"
        git commit --quiet -m "Change $file"
    done
}

@test "pre-commit reads the files of the commit, not those of the working tree" {
    change package.json staged
    printf '{ "name": "unstaged" }\n' > package.json
    run sh "$REPO_ROOT/.githooks/pre-commit"
    assert_success
    assert_equal "$(cat "$CALLS.package.json")" '{ "name": "staged" }'
}

@test "pre-commit blocks a lockfile npm 10 refuses, inside Claude Code too, and shows why" {
    change package-lock.json staged
    NPX_FAILS=1 CLAUDECODE=1 run sh "$REPO_ROOT/.githooks/pre-commit"
    assert_failure
    assert_output --partial 'Missing: left-pad from lock file'
    assert_output --partial 'npm 10 refuses package-lock.json'
}

@test "pre-commit leaves the lint to the hook of Claude Code" {
    change other.json other
    CLAUDECODE=1 run sh "$REPO_ROOT/.githooks/pre-commit"
    assert_success
    assert_equal "$(cat "$CALLS")" ''
}

@test "pre-commit blocks a commit whose lint fails" {
    change other.json other
    NPM_FAILS=1 run sh "$REPO_ROOT/.githooks/pre-commit"
    assert_failure
    assert_output --partial 'npm run lint must pass'
}
