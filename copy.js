const makeButton = document.getElementById("make-copy");
const copyMessage = document.getElementById("copy-message");
const copyResult = document.getElementById("copy-result");
const copyLink = document.getElementById("copy-link");
const copyButton = document.getElementById("copy-button");
const copyFixes = document.getElementById("copy-fixes");

// Look in playlists.json for a playlist's YouTube copy
async function findCopy(spotifyId) {
  const synced = await askGitHub("/contents/playlists.json");
  return synced.find((playlist) => playlist.spotify_url.includes(spotifyId));
}

function showLink(copy) {
  copyLink.href = copy.youtube_url;
  copyLink.textContent = copy.youtube_url;
  copyResult.hidden = false;
}

// Say if any songs are missing, and show the box to fix them
async function checkSongs(copy) {
  const missing = await askGitHub("/contents/missing.json");
  const songs = missing.filter((song) => song.playlist === copy.name);
  showFixes(copyFixes, songs, () => checkSongs(copy));

  copyMessage.textContent = songs.length > 0
    ? `${copy.name} was made, but ${countSongs(songs.length)} couldn't be found`
    : `${copy.name} is ready to send`;
}

// Wait for GitHub to finish a copy, then show its link and any missing songs
async function finishCopy(making) {
  makeButton.disabled = true;
  copyMessage.textContent = `Making ${making.name}. This can take a minute or two...`;

  try {
    let finished = true;
    try {
      await waitForRun(making.run);
    } catch {
      finished = false;
    }

    const copy = await findCopy(making.id);
    sessionStorage.removeItem("making");

    if (!copy) {
      copyMessage.textContent = `Couldn't make ${making.name}. Check it's public on Spotify, then try again.`;
    } else {
      showLink(copy);
      await checkSongs(copy);
      if (!finished) {
        copyMessage.textContent = `${making.name} was made, but some songs may be missing. The nightly sync will add them.`;
      }
    }
  } catch (error) {
    copyMessage.textContent = `Something went wrong. ${error.message}`;
  }

  makeButton.disabled = false;
}

makeButton.addEventListener("click", async () => {
  const playlist = chosen;
  makeButton.disabled = true;
  copyResult.hidden = true;
  copyFixes.replaceChildren();
  copyMessage.textContent = `Starting ${playlist.name}...`;

  try {
    const copy = await findCopy(playlist.id);
    if (copy) {
      showLink(copy);
      await checkSongs(copy);
    } else {
      const run = await startWorkflow("copy.yml", { spotify_id: playlist.id });
      const making = { id: playlist.id, name: playlist.name, run: run };
      sessionStorage.setItem("making", JSON.stringify(making));
      await finishCopy(making);
    }
  } catch (error) {
    copyMessage.textContent = `Something went wrong. ${error.message}`;
  }

  makeButton.disabled = false;
});

copyButton.addEventListener("click", async () => {
  await navigator.clipboard.writeText(copyLink.href);
  copyMessage.textContent = "Link copied";
});

// Start fresh when I go back and pick a different one
addEventListener("hashchange", () => {
  if (location.hash === "#spotify" && !makeButton.disabled) {
    copyResult.hidden = true;
    copyFixes.replaceChildren();
    copyMessage.textContent = "";
  }
});

// If I refreshed while a copy was being made, carry on where I left off
const making = JSON.parse(sessionStorage.getItem("making"));
if (making) {
  chosen = making;
  copyName.textContent = making.name;
  location.hash = "copy";
  if (keyBox.value) {
    finishCopy(making);
  } else {
    form.addEventListener("submit", () => finishCopy(making), { once: true });
  }
}
