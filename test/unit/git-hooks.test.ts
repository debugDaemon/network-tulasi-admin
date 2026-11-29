import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { env as processEnv } from "node:process";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, expect, it } from "vitest";

import packageJson from "../../package.json";

const root = fileURLToPath(new URL("../../", import.meta.url));
let directory: string;
let cwd: string;
let remote: string;
let log: string;
let env: NodeJS.ProcessEnv;

function git(...args: string[]) {
    return spawnSync("git", args, { cwd, env, encoding: "utf8" });
}

function runGit(...args: string[]) {
    const result = git(...args);
    expect(result.status, result.stderr).toBe(0);
    return result.stdout.trim();
}

function stageChange() {
    appendFileSync(join(cwd, "README.md"), "\nA staged change.\n");
    runGit("add", "README.md");
}

function commands() {
    return readFileSync(log, "utf8").trim().split("\n").filter(Boolean);
}

beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), "tulasi-git-hooks-"));
    cwd = join(directory, "repo");
    remote = join(directory, "remote.git");
    log = join(directory, "commands.log");
    const bin = join(directory, "bin");
    mkdirSync(join(cwd, ".husky"), { recursive: true });
    mkdirSync(bin);
    writeFileSync(log, "");
    writeFileSync(join(directory, "check.sh"), packageJson.scripts.check);
    writeFileSync(join(bin, "pnpm"), `#!/bin/sh
printf '%s (CI=%s)\\n' "$*" "$CI" >> "$HOOK_TEST_LOG"
case "$*" in
    "exec lint-staged") exit "\${STAGED_EXIT:-0}" ;;
    "run check") sh "$HOOK_TEST_CHECK" ;;
    "run lint") exit "\${LINT_EXIT:-0}" ;;
    "run typecheck") exit "\${TYPECHECK_EXIT:-0}" ;;
    *) echo "Unexpected pnpm invocation: $*" >&2; exit 99 ;;
esac
`, { mode: 0o755 });

    env = { ...processEnv };
    // Never let an invoking Git hook's index or worktree variables target the real repository.
    for (const key of Object.keys(env)) {
        if (key.startsWith("GIT_")) {
            delete env[key];
        }
    }
    Object.assign(env, {
        PATH: `${bin}:${env.PATH}`,
        HOME: join(directory, "home"),
        XDG_CONFIG_HOME: join(directory, "config"),
        GIT_CONFIG_GLOBAL: join(directory, "gitconfig"),
        GIT_CONFIG_NOSYSTEM: "1",
        HUSKY: "1",
        HOOK_TEST_LOG: log,
        HOOK_TEST_CHECK: join(directory, "check.sh"),
        STAGED_EXIT: "0",
        LINT_EXIT: "0",
        TYPECHECK_EXIT: "0"
    });
    writeFileSync(env.GIT_CONFIG_GLOBAL!, "");
    runGit("init", "-b", "main");
    runGit("config", "user.name", "Hook Test");
    runGit("config", "user.email", "hooks@example.invalid");
    runGit("config", "commit.gpgSign", "false");
    runGit("config", "core.hooksPath", join(directory, "disabled-hooks"));
    for (const hook of ["pre-commit", "pre-push"]) {
        copyFileSync(join(root, ".husky", hook), join(cwd, ".husky", hook));
    }
    writeFileSync(join(cwd, "README.md"), "# Hook fixture\n");
    runGit("add", ".");
    runGit("commit", "-m", "Initialize isolated hook fixture");
    execFileSync(process.execPath, [join(root, "node_modules/husky/bin.js")], { cwd, env });
    runGit("init", "--bare", remote);
});

afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
});

it("runs staged fixes and CI checks on commit, then repeats CI checks before a local push", () => {
    stageChange();
    runGit("commit", "-m", "Checked change");
    expect(commands()).toEqual([
        "exec lint-staged (CI=true)",
        "run check (CI=true)",
        "run lint (CI=true)",
        "run typecheck (CI=true)"
    ]);

    writeFileSync(log, "");
    runGit("push", remote, "HEAD:main");
    expect(commands()).toEqual([
        "run check (CI=true)",
        "run lint (CI=true)",
        "run typecheck (CI=true)"
    ]);
    expect(runGit("--git-dir", remote, "rev-parse", "refs/heads/main")).toBe(runGit("rev-parse", "HEAD"));
});

it("includes staged Markdown and configuration files in the real lint-staged task", () => {
    stageChange();
    writeFileSync(join(cwd, "settings.yaml"), "enabled: true\n");
    runGit("add", "settings.yaml");
    writeFileSync(join(directory, "bin", "eslint"), `#!/bin/sh
printf '%s\\n' "$@" > "$HOOK_TEST_LOG"
`, { mode: 0o755 });

    const result = spawnSync(process.execPath, [
        join(root, "node_modules/lint-staged/bin/lint-staged.js"),
        "--config",
        join(root, "package.json")
    ], { cwd, env: { ...env, CI: "true" }, encoding: "utf8" });
    expect(result.status, result.stderr).toBe(0);
    expect(commands()).toEqual(expect.arrayContaining([
        "--fix",
        "--no-warn-ignored",
        join(cwd, "README.md"),
        join(cwd, "settings.yaml")
    ]));
});

it.each(["LINT_EXIT", "TYPECHECK_EXIT"])("blocks both commit and push when %s fails", (failure) => {
    const initialHead = runGit("rev-parse", "HEAD");
    stageChange();
    env[failure] = "1";
    expect(git("commit", "-m", "Must fail").status).not.toBe(0);
    expect(runGit("rev-parse", "HEAD")).toBe(initialHead);

    env[failure] = "0";
    runGit("commit", "-m", "Passing checks");
    env[failure] = "1";
    writeFileSync(log, "");
    expect(git("push", remote, "HEAD:main").status).not.toBe(0);
    expect(git("--git-dir", remote, "rev-parse", "--verify", "refs/heads/main").status).not.toBe(0);
    expect(commands()).toEqual(failure === "LINT_EXIT"
        ? ["run check (CI=true)", "run lint (CI=true)"]
        : ["run check (CI=true)", "run lint (CI=true)", "run typecheck (CI=true)"]);
});

it("aborts a commit immediately if staged-file checks fail", () => {
    stageChange();
    env.STAGED_EXIT = "1";
    expect(git("commit", "-m", "Must fail").status).not.toBe(0);
    expect(commands()).toEqual(["exec lint-staged (CI=true)"]);
});

it.each(["unstaged", "staged", "untracked"])("rejects a push with %s changes before running checks", (state) => {
    if (state === "untracked") {
        writeFileSync(join(cwd, "untracked.txt"), "Not part of the commit.\n");
    } else {
        appendFileSync(join(cwd, "README.md"), "\nNot committed.\n");
        if (state === "staged") {
            runGit("add", "README.md");
        }
    }
    const result = git("push", remote, "HEAD:main");
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("commit or stash all changes");
    expect(commands()).toEqual([]);
    expect(git("--git-dir", remote, "rev-parse", "--verify", "refs/heads/main").status).not.toBe(0);
});

it("does not validate a different branch using the current checkout", () => {
    runGit("branch", "other");
    stageChange();
    runGit("commit", "-m", "Only on main");
    writeFileSync(log, "");
    const result = git("push", remote, "other:main");
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("is not the checked-out commit");
    expect(commands()).toEqual([]);
});
