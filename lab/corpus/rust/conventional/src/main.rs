mod ledger;
mod project;
mod report;

use project::valid_project;

fn select(args: &[String]) -> Result<String, &'static str> {
    let [name] = args else {
        return Err("usage: select PROJECT");
    };
    if !valid_project(name) {
        return Err("invalid project");
    }
    let mut sheet = ledger::read()?;
    sheet.active = Some(name.clone());
    ledger::save(&sheet)?;
    Ok(format!("selected {name}\n"))
}

fn log(args: &[String]) -> Result<String, &'static str> {
    let [value] = args else {
        return Err("usage: log MINUTES");
    };
    let minutes = value
        .parse::<u64>()
        .ok()
        .filter(|&n| n > 0)
        .ok_or("invalid minutes")?;
    let mut sheet = ledger::read()?;
    let name = sheet.active.as_ref().ok_or("select a project first")?;
    let total = sheet.totals.entry(name.clone()).or_default();
    *total = total.checked_add(minutes).ok_or("minutes overflow")?;
    let result = format!("{name} {total}\n");
    ledger::save(&sheet)?;
    Ok(result)
}

fn main() {
    let mut args = std::env::args().skip(1);
    let name = args.next().unwrap_or_default();
    let args = args.collect::<Vec<_>>();
    let result = match name.as_str() {
        "select" => select(&args),
        "log" => log(&args),
        "report" => report::run(&args),
        _ => Err("usage: hours select|log|report"),
    };
    match result {
        Ok(output) => print!("{output}"),
        Err(error) => {
            eprintln!("{error}");
            std::process::exit(2);
        }
    }
}
