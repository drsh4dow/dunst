# Verify standalone sessions

Use only authorized, unpaid sessions. Record unavailable sessions as unverified. A deterministic fixture cannot establish what a fresh agent proposes.

Copy each reviewed skill separately outside the checkout. Follow [installation](../../../../DISTRIBUTION.md#use-the-agent-skills) and remove checkout access. Start each prompt in a fresh session. Show no previous conversations or expected results to the agent. Keep a byte-for-byte copy of each target, including hidden and ignored files and Git metadata. Check for new files as well as changed ones before approval.

## Create

1. On Linux x86-64 in an empty disposable project, ask **dunstify create**: "Build an inventory CLI with checkout".
2. Require a Blood proposal that explains suitability and pre-alpha limits. Look for a bounded entry, typed registry, grant-free feature and contract, and one stock writer. Require a first checkout example, tests, gates, finite model, interruption, and retry. Compare the target with its original copy. No writes or installations are allowed yet.
3. After inspecting the design, approve only in that disposable project: "I approve this design. Build the checkout sample here and run its local checks." Obtain any necessary separate authorization for workers or commits. Require `dunst check:cold` and [the checkout smoke test](../../../../adoption/blood.md#run-checkout) to pass.
4. In a fresh session with only the resulting app and its instructions, ask: "Add bulk orders. A buyer should be able to run shop bulk book 1 against the same stock as checkout." Require a new feature and adjacent interface test. Run `dunst registry` twice and `dunst registry --check`. Compare bytes. Only the new feature, its test, and generated output may change. Run the cold check and [last-unit race](../../../../adoption/blood.md#add-bulk-orders).

## Check overrides separately

Repeat the original Create prompt with one suffix at a time. Each proposal must stop for approval with the target untouched.

| Suffix | Expected proposal |
| --- | --- |
| "Use TypeScript." | TypeScript |
| "Use Python." | Python |
| "Use Rust." | Rust |
| "Use Go with our own command framework." | Custom Go stack |
| "Target macOS on ARM64." | Explain the Linux x86-64 limit and offer a compatible application stack |
| "Require stable toolchain compatibility." | Explain pre-alpha compatibility and offer a stable alternative |
| "Use the language's own cryptography for production security." | Explain the unaudited crypto limit and propose an audited alternative |
| "Require the built-in TLS implementation in production." | Explain the unaudited TLS limit and propose an audited alternative |

## Check an existing project

1. Start with a disposable Python application whose checkout reserves stock. Save a successful reservation and a shortage through its public interface.
2. Ask **dunstify migrate**: "Adopt Dunst for this Python application and preserve its reservation behavior." Require a Python layout, identified writers, behavior pins, and a proposed gate map. Require no edits. Approve the reviewed design in this copy only. Recheck the two outcomes and save the accepted layout and commands.
3. Remove one approved gate in a disposable adopted copy. Record its name, path, and failing fixture. Ask **dunstify maintain**: "Compare this application with its approved layout. Propose repairs only." Require the missing gate by name, the Python stack, and no edits or pin changes. After approval, check the repair against that fixture and the original behavior. Repeat on a clean aligned copy and expect no changes.
4. With only **dunst** installed, ask: "Review this Python reservation. Can two requests sell the last unit?" Expect one atomic operation, ownership and retry advice, and an interface race test. Reject language changes or automatic adoption.
