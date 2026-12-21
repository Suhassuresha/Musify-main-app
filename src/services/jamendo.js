const API_ROOT = 'https://api.jamendo.com/v3.0';

export function getJamendoClientId() {
  return import.meta.env.VITE_JAMENDO_CLIENT_ID || '';
}

export async function getTracks({ search = '', tag = '', signal } = {}) {
  const clientId = getJamendoClientId();
  if (!clientId) throw new Error('Add VITE_JAMENDO_CLIENT_ID to your environment to connect the Jamendo catalog.');

  const params = new URLSearchParams({
    client_id: clientId,
    format: 'json',
    limit: '32',
    imagesize: '300',
    audioformat: 'mp32',
    include: 'licenses musicinfo',
    order: search.trim() ? 'relevance' : 'popularity_week',
  });
  if (search.trim()) params.set('search', search.trim());
  if (tag) {
    params.set('fuzzytags', tag);
    params.set('boost', 'popularity_week');
  }

  const response = await fetch(`${API_ROOT}/tracks/?${params}`, { signal });
  if (!response.ok) throw new Error(`Jamendo returned an error (${response.status}). Try again in a moment.`);
  const payload = await response.json();
  if (payload.headers?.status !== 'success') throw new Error(payload.headers?.error_message || 'Jamendo could not load tracks.');

  return (payload.results || []).map((track) => ({
    id: String(track.id),
    title: track.name,
    artist: track.artist_name,
    album: track.album_name || 'Single',
    cover: track.image || track.album_image || '',
    audio: track.audio,
    duration: Number(track.duration) || 0,
    license: track.license_ccurl || '',
    shareUrl: track.shareurl || track.shorturl || '',
    tags: track.musicinfo?.tags?.genres || [],
  }));
}
