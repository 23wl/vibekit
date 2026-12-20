# vibekit

One toolkit for vibecoders: project health, code-change safety checks, and plain-English git explanations.

## Install

```bash
npm install -g git+https://github.com/23wl/vibekit.git
# or
npx github:23wl/vibekit
```

Or clone and link:
```bash
git clone https://github.com/23wl/vibekit.git && cd vibekit && npm link
```

## Usage

```bash
vibekit doctor          # project health
vibekit doctor --fix    # apply suggested fixes automatically
vibekit check           # safety check code changes
vibekit check --staged  # check staged changes
vibekit explain         # explain git changes
vibekit explain --last  # explain last commit
```

## License

MIT
