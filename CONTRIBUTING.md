# Contribute a run

Let your own model build the Moorhuhn game. Three steps, one file, no setup from this repository.

**1. Copy the prompt.** Create an empty folder called `moorhuhn`, start your agent in it and paste
the [Moorhuhn prompt](https://benchmark.securesight.ai/prompt/moorhuhn.txt). It is in German; leave it
as it is, every model got the same text. Any agent works that can write files and run commands, for
example VS Code Copilot Chat, pi or Claude Code.

**2. Let it run.** Do not help, just wait. Have the server write its log next to the folder, the speed
is measured from it. For llama.cpp, add this to the start command:

```bash
--log-file server.log
```

For any other server, redirect its output to `server.log`. No log? Submit anyway, the run is then listed
without a speed.

**3. Hand it in.** Pack the folder and the log into one file. Run this one level above `moorhuhn`, on
Windows, Linux or macOS:

```bash
tar -czf moorhuhn.tar.gz --exclude=node_modules --exclude=.git --exclude=.env moorhuhn server.log
```

Then drag the file into the **[form](https://github.com/KaiFelixBennett/local-ai-amd-benchmark/issues/new?template=moorhuhn.yml)**.

## What happens next

The game gets played and rated on the same four criteria as every other run: game feel, presentation,
code quality and scope, ten points each. The speed is recomputed from your log. Then the run goes into
the [table](https://benchmark.securesight.ai/en#modelle), playable for everyone, with your name if you
want.

## What counts

- **The prompt stays unchanged**, and the folder is empty at the start.
- **One prompt, no help.** If you had to say "continue" or restart, say so in the form. The run still counts.
- **No keys, no private data.** Everything you submit is public. Logs can contain paths and user names.

## Prefer a pull request?

Put the game into `benchmarks/<model>/moorhuhn-<server>-<hardware>/` and the log into `evidence/logs/`,
without `node_modules`. You do not need to touch the tables or `data/runs.json`. To see your own figures first:

```bash
python scripts/parse_logs.py path/to/server.log
```

Seven log formats are read, llama.cpp and Gufo among them. The header of the script lists them all.
