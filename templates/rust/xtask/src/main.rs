use std::process::{Command, ExitCode};

const CHECK: [&str; 6] = [
    "cargo fmt --all --check",
    "cargo clippy --workspace --all-targets --locked -- -D warnings",
    "cargo-machete",
    "cargo deny check",
    "cargo test --workspace --locked",
    "dunst lint",
];

fn main() -> ExitCode {
    if std::env::args().nth(1).as_deref() != Some("check") {
        eprintln!("usage: cargo xtask check");
        return ExitCode::FAILURE;
    }
    for step in CHECK {
        println!("$ {step}");
        let mut words = step.split(' ');
        let program = words.next().unwrap_or_default();
        match Command::new(program).args(words).status() {
            Ok(status) if status.success() => {}
            Ok(_) => return ExitCode::FAILURE,
            Err(error) => {
                eprintln!("{program}: {error}");
                return ExitCode::FAILURE;
            }
        }
    }
    ExitCode::SUCCESS
}
