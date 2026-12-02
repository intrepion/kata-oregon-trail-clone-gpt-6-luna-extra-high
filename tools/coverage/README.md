# Westward Trail authored coverage

With Node.js 24 and npm, run from the repository root:

    npm --prefix tools/coverage ci --ignore-scripts --no-audit --no-fund
    npm --prefix tools/coverage run coverage

To keep the report, pass an absolute output path after `--`. Istanbul measures the sole authored application source, `game.ts`, in a deterministic Node VM. It excludes the generated `game.js` and tooling scripts. Tests exercise expedition decisions and save restoration with DOM and storage fixtures; crafted saves isolate specific encounters and outcomes. A coverage result does not establish browser compatibility or visual fidelity. The ordinary repository tests and build are separate.
