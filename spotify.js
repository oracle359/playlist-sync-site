const clientId = "adcfb9d5d7e1472b9dab608ff4ec53c1";
const pageUrl = "https://oracle359.github.io/playlist-sync-site/switches.html";

const spotifyButton = document.getElementById("spotify-button");
const spotifyMessage = document.getElementById("spotify-message");
const spotifyList = document.getElementById("spotify-list");

// Turn random or scrambled bytes into text that's safe in a web address
function toText(bytes) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

// Send me to Spotify to sign in
async function signIn() {
  const password = toText(crypto.getRandomValues(new Uint8Array(64)));
  const visit = toText(crypto.getRandomValues(new Uint8Array(16)));
  sessionStorage.setItem("spotify-password", password);
  sessionStorage.setItem("spotify-visit", visit);

  const scrambled = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(password));

  location.href = "https://accounts.spotify.com/authorize?" + new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: pageUrl,
    scope: "playlist-read-private",
    state: visit,
    code_challenge_method: "S256",
    code_challenge: toText(new Uint8Array(scrambled))
  });
}

// Swap the code Spotify sent back for a token, which lasts an hour
async function getSpotifyToken(code) {
  const reply = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: clientId,
      grant_type: "authorization_code",
      code: code,
      redirect_uri: pageUrl,
      code_verifier: sessionStorage.getItem("spotify-password")
    })
  });
  if (!reply.ok) {
    throw new Error(`Spotify sign-in gave error ${reply.status}`);
  }
  return (await reply.json()).access_token;
}

async function askSpotify(url, token) {
  const reply = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!reply.ok) {
    throw new Error(`Spotify gave error ${reply.status}`);
  }
  return reply.json();
}

// Get every playlist I made, a page at a time
async function getMyPlaylists(token) {
  const me = await askSpotify("https://api.spotify.com/v1/me", token);
  const mine = [];
  let url = "https://api.spotify.com/v1/me/playlists?limit=50";

  while (url) {
    const page = await askSpotify(url, token);
    mine.push(...page.items.filter((playlist) => playlist?.owner.id === me.id));
    url = page.next;
  }
  return mine;
}

// Only keep the dates for next time on a private device
const dateStore = localStorage.getItem("playlist-key") ? localStorage : sessionStorage;
const savedDates = JSON.parse(dateStore.getItem("spotify-dates") ?? "{}");

// Find when a playlist's first song was added
async function getStartDate(playlist, token) {
  if (savedDates[playlist.id]) return savedDates[playlist.id];

  await new Promise((resolve) => setTimeout(resolve, 100));
  const url = `https://api.spotify.com/v1/playlists/${playlist.id}/items?limit=100&fields=items(added_at)`;
  const page = await askSpotify(url, token);
  const dates = page.items.map((item) => item.added_at).filter(Boolean).sort();
  if (dates.length === 0) return "";

  savedDates[playlist.id] = dates[0];
  dateStore.setItem("spotify-dates", JSON.stringify(savedDates));
  return dates[0];
}

const copyName = document.getElementById("copy-name");
let chosen = null;

// Remember which playlist I picked, and go to the copy screen
function choosePlaylist(playlist) {
  chosen = playlist;
  copyName.textContent = playlist.name;
  location.hash = "copy";
}

// Get the Spotify IDs of the playlists I already sync
async function getSyncedIds() {
  try {
    const synced = await askGitHub("/contents/playlists.json");
    return synced.map((playlist) => playlist.spotify_url.split("/playlist/")[1].split("?")[0]);
  } catch {
    return [];
  }
}

async function showSpotifyPlaylists(code) {
  spotifyMessage.textContent = "Loading your Spotify playlists...";
  try {
    const token = await getSpotifyToken(code);
    const syncedIds = await getSyncedIds();
    const mine = await getMyPlaylists(token);
    const playlists = mine.filter((playlist) => !syncedIds.includes(playlist.id));
    for (const [index, playlist] of playlists.entries()) {
      spotifyMessage.textContent = `Checking dates: ${index + 1} of ${playlists.length}`;
      playlist.startDate = await getStartDate(playlist, token);
    }
    playlists.sort((a, b) => b.startDate.localeCompare(a.startDate));

    for (const playlist of playlists) {
      const date = playlist.startDate
        ? new Date(playlist.startDate).toLocaleDateString("en-GB")
        : "no date";
      const row = document.createElement("li");
      const pick = document.createElement("button");
      pick.textContent = `${playlist.name} (${date})`;
      pick.addEventListener("click", () => choosePlaylist(playlist));
      row.append(pick);
      spotifyList.append(row);
    }
    spotifyMessage.textContent = `${playlists.length} playlists without a YouTube copy`;
    spotifyButton.hidden = true;
  } catch (error) {
    spotifyMessage.textContent = `Couldn't load your Spotify playlists. ${error.message}`;
  }
}

spotifyButton.addEventListener("click", signIn);

// If Spotify has just sent me back, tidy the address and carry on
const answer = new URLSearchParams(location.search);
if (answer.has("state")) {
  history.replaceState(null, "", location.pathname + "#spotify");
  if (answer.get("state") !== sessionStorage.getItem("spotify-visit")) {
    spotifyMessage.textContent = "That sign-in didn't start here, so please try again";
  } else if (answer.has("code")) {
    showSpotifyPlaylists(answer.get("code"));
  } else {
    spotifyMessage.textContent = "You didn't sign in to Spotify";
  }
}
