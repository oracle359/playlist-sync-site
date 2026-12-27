const playlistBox = document.getElementById("playlist-box");
const playlistNames = document.getElementById("playlist-names");
const wrongMessage = document.getElementById("wrong-message");
const wrongSongs = document.getElementById("wrong-songs");
const wrongFix = document.getElementById("wrong-fix");

let songLists = {};
let versions = {};

// Get every playlist's songs, and fill the drop-down with the names
async function loadSongs() {
  wrongMessage.textContent = "Loading...";
  try {
    songLists = await askGitHub("/contents/songs.json");
    // There's no file until the nightly sync has looked for other versions
    versions = await askGitHub("/contents/versions.json").catch(() => ({}));

    playlistNames.replaceChildren();
    for (const name of Object.keys(songLists)) {
      const option = document.createElement("option");
      option.value = name;
      playlistNames.append(option);
    }
    showSongs();
  } catch (error) {
    wrongMessage.textContent = `Couldn't load your songs. ${error.message}`;
  }
}

// List the chosen playlist's songs, as buttons I can click
function showSongs() {
  const typed = playlistBox.value.trim().toLowerCase();
  const name = Object.keys(songLists).find((name) => name.toLowerCase() === typed);
  wrongSongs.replaceChildren();
  wrongFix.replaceChildren();
  wrongMessage.textContent = name ? "Click the song that's wrong" : "";
  if (!name) return;

  for (const song of songLists[name]) {
    const button = document.createElement("button");
    button.textContent = `${song.title} - ${song.artist}`;
    button.addEventListener("click", () => showWrongSong(song));

    const match = document.createElement("small");
    match.textContent = `On YouTube: ${song.youtube_title || "just added"}`;

    const item = document.createElement("li");
    item.append(button, match);
    wrongSongs.append(item);
  }
}

// Swap the list for one song, with the other versions to choose from
function showWrongSong(song) {
  const others = (versions[song.id] || []).filter((option) => option.video_id !== song.video_id);
  wrongSongs.replaceChildren();
  wrongMessage.replaceChildren(
    makeLink("Hear the YouTube version it has now", `https://music.youtube.com/watch?v=${song.video_id}`)
  );
  showFixes(wrongFix, [{ ...song, options: others }], loadSongs, (choices) => previewSwap(song, others, choices));

  const back = document.createElement("button");
  back.textContent = "Back to the songs";
  back.addEventListener("click", showSongs);
  wrongFix.append(back);
  scrollTo(0, 0);
}

// Say what will change on YouTube, so I can check before it happens
function previewSwap(song, others, choices) {
  const newId = choices[song.id];
  const picked = others.find((option) => option.video_id === newId);
  let putOn = "the song from your link";
  if (picked) putOn = `${picked.title} - ${picked.artist}`;
  if (newId === "none") putOn = "nothing, as it isn't on YouTube";

  const names = Object.keys(songLists).filter((name) => {
    return songLists[name].some((other) => other.id === song.id);
  });

  return [
    "This will change your YouTube playlists.",
    `Take off: ${song.youtube_title || song.title}`,
    `Put on: ${putOn}`,
    `Playlists: ${names.join(", ")}`,
    "Go ahead?"
  ].join("\n\n");
}

playlistBox.addEventListener("input", showSongs);
// Clear the box when I click it, so the drop-down shows every playlist again
playlistBox.addEventListener("focus", () => {
  playlistBox.value = "";
});

// Load the songs whenever I open this screen, once there's a key to use
function openWrong() {
  if (location.hash === "#wrong" && keyBox.value) loadSongs();
}

addEventListener("hashchange", openWrong);
form.addEventListener("submit", openWrong);
openWrong();
