const makeButton = document.getElementById("make-copy");
const copyMessage = document.getElementById("copy-message");
const copyResult = document.getElementById("copy-result");
const copyLink = document.getElementById("copy-link");
const copyButton = document.getElementById("copy-button");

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

makeButton.addEventListener("click", async () => {
  const playlist = chosen;
  makeButton.disabled = true;
  copyResult.hidden = true;
  copyMessage.textContent = `Making ${playlist.name}. This can take a minute or two...`;

  try {
    let copy = await findCopy(playlist.id);
    let finished = true;

    if (!copy) {
      try {
        await runWorkflow("copy.yml", { spotify_id: playlist.id });
      } catch {
        finished = false;
      }
      copy = await findCopy(playlist.id);
    }

    if (!copy) {
      copyMessage.textContent = `Couldn't make ${playlist.name}. Check it's public on Spotify, then try again.`;
    } else {
      showLink(copy);
      copyMessage.textContent = finished
        ? `${playlist.name} is ready to send`
        : `${playlist.name} was made, but some songs may be missing. The nightly sync will add them.`;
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
    copyMessage.textContent = "";
  }
});
