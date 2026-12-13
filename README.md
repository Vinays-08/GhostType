# GhostType Demo

Replay code in a new, unsaved VS Code editor for recorded walkthroughs. A status bar item shows playback and speed. The text caret follows each character. The system mouse stays under your control.

## Install and try

Use VS Code 1.96 or newer. Download GhostType.vsix, open the command palette (Ctrl+Shift+P), choose **Extensions: Install from VSIX**, and select the file. Click the GhostType play button in the bottom status bar or right-click inside a code editor and choose **GhostType: Start Demo**. Select **Sample Java program**.

You can also use the active file, a selection, a local file, or a public GitHub file link containing /blob/. GitHub playback downloads text from raw.githubusercontent.com. Only use code you have permission to show. The extension does not execute the code.

## Controls

With editor focus, press Ctrl+Alt plus S to start, P to pause or resume, X to stop, F to double speed, or D to halve speed. Switching tabs pauses playback. Return to the output tab to resume. Save after playback finishes. Input is limited to 100,000 characters.

## Build

Run `python build.py` with Python 3 in the project directory. The build script generates the packaged manifest and writes GhostType.vsix. The script regenerates package.json.

## Tutorial pacing in 1.1.0

Identifiers start slowly and speed up. Leading indentation appears together. Blank lines and lines ending in braces or a colon give the viewer extra reading time. Timing is repeatable for voiceovers. The demo indicator stays visible in the status bar. Playback does not change code authorship or simulate hardware input.

## Visual Demo (1.2.0)

Click GhostType, choose **Visual Demo • Java correction** or **Visual Demo • Current file or selection**, then press Play. The separate panel shows a virtual arrow, line highlights, three speeds and optional previous-line reviews. Only the Java lesson illustrates correcting printIn to println. The panel never moves the OS pointer or edits your file.
