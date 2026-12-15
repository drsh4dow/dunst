mod client;
mod features;
mod primitives;

fn main() {
    let mut args = std::env::args().skip(1);
    let name = args.next().unwrap_or_default();
    let result = features::COMMANDS
        .iter()
        .find(|(command, _)| *command == name)
        .ok_or("usage: hours select|log|report")
        .and_then(|(_, run)| run(&args.collect::<Vec<_>>()));
    match result {
        Ok(output) => print!("{output}"),
        Err(error) => {
            eprintln!("{error}");
            std::process::exit(2);
        }
    }
}
