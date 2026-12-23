use std::env;
use std::io::{self, Write as _};
use std::process::{Command, ExitCode};

const CHECK: [&str; 6] = [
    "cargo fmt --all --check",
    "cargo clippy --workspace --all-targets --locked -- -D warnings",
    "cargo-machete",
    "cargo deny check",
    "cargo test --workspace --locked",
    "dunst lint",
];

fn main() -> io::Result<ExitCode> {
    if env::args().nth(1).as_deref() != Some("check") {
        writeln!(io::stderr(), "usage: cargo xtask check")?;
        return Ok(ExitCode::FAILURE);
    }
    for step in CHECK {
        writeln!(io::stdout(), "$ {step}")?;
        let mut words = step.split(' ');
        let program = words.next().unwrap_or_default();
        #[expect(clippy::disallowed_methods, reason = "xtask runs the workspace checks")]
        let result = Command::new(program).args(words).status();
        match result {
            Ok(status) if status.success() => {}
            Ok(_) => return Ok(ExitCode::FAILURE),
            Err(error) => {
                writeln!(io::stderr(), "{program}: {error}")?;
                return Ok(ExitCode::FAILURE);
            }
        }
    }
    Ok(ExitCode::SUCCESS)
}
