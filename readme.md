# Jira Sprint Review Generator

Automatically generates Sprint Review agendas from Jira tickets with smart categorization.

## What This App Does

- **Fetches tickets** from your current Jira sprint
- **Categorizes them** into Public (stakeholder demos) and Internal (team review)
- **Generates agenda** using your custom template
- **Saves to file** and copies to clipboard

## How to Run

### Windows & macOS (Standalone)
1. Download the executable from `executables/` folder:
   - **Windows**: `jira-sprint-review-generator-win.exe`
   - **macOS**: `jira-sprint-review-generator-macos`
2. Double-click to run
3. Follow the setup wizard on first run

### Development & Building

**Setup for development:**
1. Copy the sample config: `cp config.sample.yaml config.yaml`
2. Edit `config.yaml` with your Jira details
3. Run locally: `yarn dev`

**Build standalone executables:**
```bash
yarn build-pkg
```

Creates executables for Windows and macOS in the `executables/` folder.

## Configuration

The app uses a `config.yaml` file for settings. For security:

- `config.yaml` is ignored by git (contains sensitive data)
- `config.sample.yaml` is the template (safe to commit)
- First-time users can copy the sample: `cp config.sample.yaml config.yaml`