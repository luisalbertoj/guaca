use std::process::Command;

/// Environment variables that may carry the commit being built, in order of preference.
const VERSION_VARS: [&str; 4] = ["GUACA_VERSION", "SOURCE_COMMIT", "COMMIT_SHA", "GITHUB_SHA"];

fn main() {
    println!("cargo::rerun-if-changed=database/migrations");
    println!("cargo::rerun-if-changed=database/schema");

    for var in VERSION_VARS {
        println!("cargo::rerun-if-env-changed={var}");
    }
    for path in ["HEAD", "refs/heads", "packed-refs"] {
        if let Some(path) = git(&["rev-parse", "--git-path", path]) {
            println!("cargo::rerun-if-changed={path}");
        }
    }

    let version = VERSION_VARS
        .iter()
        .find_map(|var| std::env::var(var).ok().filter(|value| !value.trim().is_empty()))
        .or_else(|| git(&["rev-parse", "HEAD"]))
        .map(|sha| sha.trim().chars().take(12).collect::<String>())
        .unwrap_or_else(|| "dev".to_owned());

    println!("cargo::rustc-env=GUACA_VERSION={version}");
}

fn git(args: &[&str]) -> Option<String> {
    let output = Command::new("git").args(args).output().ok()?;
    output
        .status
        .success()
        .then(|| String::from_utf8_lossy(&output.stdout).trim().to_owned())
        .filter(|value| !value.is_empty())
}
