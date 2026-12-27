const reportMessage = document.getElementById("report-message");
const reportList = document.getElementById("report-list");
const reportFixes = document.getElementById("report-fixes");

// Turn 1 into "1 song" and 2 into "2 songs"
function countSongs(number) {
  return number === 1 ? "1 song" : `${number} songs`;
}

// List what happened to one playlist, or nothing if it didn't change
function describe(result) {
  if (result.skipped) {
    return [`Skipped, as Spotify gave error ${result.skipped}`];
  }

  const lines = [];
  for (const title of result.added) lines.push(`Added: ${title}`);
  for (const title of result.removed) lines.push(`Removed: ${title}`);
  if (result.moved > 0) lines.push(`Moved: ${countSongs(result.moved)}`);
  if (result.missing > 0) lines.push(`Couldn't find: ${countSongs(result.missing)}`);
  return lines;
}

// Add a playlist's name and its lines to the screen
function addResult(name, lines) {
  const heading = document.createElement("h3");
  heading.textContent = name;

  const items = document.createElement("ul");
  for (const line of lines) {
    const item = document.createElement("li");
    item.textContent = line;
    items.append(item);
  }
  reportList.append(heading, items);
}

async function showReport() {
  reportMessage.textContent = "Loading...";

  try {
    const report = await askGitHub("/contents/report.json");
    const missing = await askGitHub("/contents/missing.json");
    const finished = new Date(report.finished).toLocaleString("en-GB", {
      dateStyle: "full",
      timeStyle: "short"
    });

    reportList.replaceChildren();
    let unchanged = 0;
    for (const result of report.playlists) {
      const lines = describe(result);
      if (lines.length > 0) {
        addResult(result.name, lines);
      } else {
        unchanged++;
      }
    }
    reportMessage.textContent = `${finished}. Playlists with nothing to report: ${unchanged}`;
    showFixes(reportFixes, missing, showReport);
  } catch (error) {
    reportMessage.textContent = `Couldn't load the report. ${error.message}`;
  }
}

// Load the report whenever I open this screen, once there's a key to use
function openReport() {
  if (location.hash === "#report" && keyBox.value) showReport();
}

addEventListener("hashchange", openReport);
form.addEventListener("submit", openReport);
openReport();
