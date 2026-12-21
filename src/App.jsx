import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getTracks } from './services/jamendo';
import './App.css';

const MOODS = [
  { name: 'All sounds', tag: '' },
  { name: 'Ambient', tag: 'ambient' },
  { name: 'Electronic', tag: 'electronic' },
  { name: 'Jazz', tag: 'jazz' },
  { name: 'Indie', tag: 'indie' },
  { name: 'Piano', tag: 'piano' },
  { name: 'Soul', tag: 'soul' },
];

const iconPaths = {
  spark: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.1L12 19l-1.9-5.9L4 11l6.1-2.2L12 3Z"/><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z"/></>,
  search: <><circle cx="10.8" cy="10.8" r="6.5"/><path d="m16 16 4.5 4.5"/></>,
  home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1V10Z"/></>,
  library: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5Z"/><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20"/></>,
  heart: <path d="M20.8 8.8c0 4.2-8.8 10-8.8 10s-8.8-5.8-8.8-10A4.3 4.3 0 0 1 11 6.3a4.3 4.3 0 0 1 9.8 2.5Z"/>,
  plus: <><path d="M12 5v14M5 12h14"/></>,
  play: <path d="m8 5 12 7-12 7V5Z"/>,
  pause: <><path d="M8 5h3v14H8zM15 5h3v14h-3z"/></>,
  next: <><path d="m5 5 10 7-10 7V5ZM19 5v14"/></>,
  previous: <><path d="m19 5-10 7 10 7V5ZM5 5v14"/></>,
  volume: <><path d="M4 10v4h4l5 4V6l-5 4H4Z"/><path d="M17 9a5 5 0 0 1 0 6M19.5 6.5a9 9 0 0 1 0 11"/></>,
  more: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
  close: <><path d="m6 6 12 12M18 6 6 18"/></>,
  arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
  disc: <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/></>,
  queue: <><path d="M4 6h16M4 12h16M4 18h10"/></>,
};

function Icon({ name, size = 18, className = '' }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{iconPaths[name]}</svg>;
}

function readStore(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

function writeStore(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Keep the session usable if storage is unavailable. */ }
}

function formatTime(seconds = 0) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

function Cover({ track, className = '' }) {
  return <div className={`cover ${className}`}>
    {track?.cover ? <img src={track.cover} alt="" loading="lazy" /> : <div className="cover-art"><span /></div>}
    <div className="cover-sheen" />
  </div>;
}

function App() {
  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [mood, setMood] = useState(MOODS[0]);
  const [section, setSection] = useState('discover');
  const [liked, setLiked] = useState(() => { const value = readStore('musify-liked-v1', []); return Array.isArray(value) ? value : []; });
  const [playlists, setPlaylists] = useState(() => { const value = readStore('musify-playlists-v1', []); return Array.isArray(value) ? value : []; });
  const [activePlaylistId, setActivePlaylistId] = useState('');
  const [playlistModal, setPlaylistModal] = useState(false);
  const [playlistName, setPlaylistName] = useState('');
  const [menuTrackId, setMenuTrackId] = useState('');
  const [currentTrack, setCurrentTrack] = useState(null);
  const [queue, setQueue] = useState([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.72);
  const [playbackError, setPlaybackError] = useState('');
  const audioRef = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 320);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getTracks({ search: debouncedQuery, tag: mood.tag, signal: controller.signal })
      .then((results) => setTracks(results))
      .catch((err) => { if (err.name !== 'AbortError') setError(err.message || 'Could not reach Jamendo.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [debouncedQuery, mood]);

  useEffect(() => { writeStore('musify-liked-v1', liked); }, [liked]);
  useEffect(() => { writeStore('musify-playlists-v1', playlists); }, [playlists]);

  useEffect(() => {
    const onShortcut = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, []);

  useEffect(() => {
    if (!audioRef.current || !currentTrack) return;
    const audio = audioRef.current;
    audio.src = currentTrack.audio;
    setProgress(0);
    setDuration(currentTrack.duration || 0);
    setPlaybackError('');
    if (isPlaying) audio.play().catch(() => { setIsPlaying(false); setPlaybackError('This track could not start. Try another one.'); });
    else audio.pause();
  }, [currentTrack, isPlaying]);

  useEffect(() => { if (audioRef.current) audioRef.current.volume = volume; }, [volume]);

  const visibleTracks = useMemo(() => {
    if (section === 'liked') return liked;
    if (section === 'playlist') return playlists.find((playlist) => playlist.id === activePlaylistId)?.tracks || [];
    return tracks;
  }, [section, liked, playlists, activePlaylistId, tracks]);

  const title = section === 'liked' ? 'Your liked tracks' : section === 'playlist' ? (playlists.find((playlist) => playlist.id === activePlaylistId)?.name || 'Playlist') : debouncedQuery ? `Results for “${debouncedQuery}”` : 'Find your frequency';
  const subtitle = section === 'liked' ? 'All the sounds you’ve kept close.' : section === 'playlist' ? 'A little world of your own making.' : 'A living collection of independent music, made to find you where you are.';
  const activeTrackIndex = queue.findIndex((track) => track.id === currentTrack?.id);
  const firstTrack = visibleTracks[0] || tracks[0];

  const playTrack = useCallback((track, source = visibleTracks) => {
    if (!track?.audio) return;
    const ordered = source?.length ? source : [track];
    setQueue(ordered);
    setCurrentTrack(track);
    setIsPlaying(true);
    setPlaybackError('');
  }, [visibleTracks]);

  const togglePlayback = () => {
    if (!currentTrack) {
      if (firstTrack) playTrack(firstTrack, visibleTracks);
      return;
    }
    setIsPlaying((playing) => !playing);
  };

  const playRelative = (offset) => {
    if (!queue.length) return;
    const currentIndex = Math.max(activeTrackIndex, 0);
    const next = queue[(currentIndex + offset + queue.length) % queue.length];
    setCurrentTrack(next);
    setIsPlaying(true);
  };

  const toggleLike = (track) => setLiked((items) => items.some((item) => item.id === track.id) ? items.filter((item) => item.id !== track.id) : [track, ...items]);
  const isLiked = (track) => liked.some((item) => item.id === track.id);

  const createPlaylist = (event) => {
    event.preventDefault();
    const name = playlistName.trim();
    if (!name) return;
    const playlist = { id: globalThis.crypto?.randomUUID?.() || `playlist-${Date.now()}`, name, tracks: [] };
    setPlaylists((items) => [...items, playlist]);
    setActivePlaylistId(playlist.id);
    setSection('playlist');
    setPlaylistName('');
    setPlaylistModal(false);
  };

  const addToPlaylist = (playlistId, track) => {
    setPlaylists((items) => items.map((playlist) => playlist.id !== playlistId || playlist.tracks.some((item) => item.id === track.id) ? playlist : { ...playlist, tracks: [...playlist.tracks, track] }));
    setMenuTrackId('');
  };

  const progressPercent = duration ? Math.min(100, (progress / duration) * 100) : 0;

  return <div className="musify-app">
    <div className="ambient ambient-one" /><div className="ambient ambient-two" /><div className="grain" />
    <aside className="sidebar">
      <div className="brand"><span className="brand-glyph"><Icon name="spark" size={21} /></span><span>musify<span className="brand-period">.</span></span></div>
      <div className="side-caption">YOUR SPACE</div>
      <nav className="primary-nav" aria-label="Main navigation">
        <button className={section === 'discover' ? 'nav-item active' : 'nav-item'} onClick={() => { setSection('discover'); setActivePlaylistId(''); }}><Icon name="home" />Discover<span className="nav-glow" /></button>
        <button className={section === 'liked' ? 'nav-item active' : 'nav-item'} onClick={() => { setSection('liked'); setActivePlaylistId(''); }}><Icon name="heart" />Liked tracks</button>
      </nav>
      <div className="side-divider" />
      <div className="playlist-heading"><span className="side-caption">YOUR PLAYLISTS</span><button className="icon-button small" aria-label="Create playlist" title="Create playlist" onClick={() => setPlaylistModal(true)}><Icon name="plus" size={17} /></button></div>
      <nav className="playlist-nav" aria-label="Playlists">
        {playlists.map((playlist) => <button key={playlist.id} className={section === 'playlist' && activePlaylistId === playlist.id ? 'playlist-link selected' : 'playlist-link'} onClick={() => { setSection('playlist'); setActivePlaylistId(playlist.id); }}><span className="playlist-dot" />{playlist.name}<span className="playlist-count">{playlist.tracks.length}</span></button>)}
        {!playlists.length && <p className="empty-side">Your playlists will live here.</p>}
      </nav>
      <div className="sidebar-bottom">
        <div className="side-note"><span className="note-orb"><Icon name="disc" size={15} /></span><div><strong>Independent sound.</strong><span>Openly shared by artists.</span></div></div>
        <span className="side-version">A LITTLE MORE FEELING, EVERY DAY</span>
      </div>
    </aside>

    <main className="main-content">
      <header className="topbar">
        <div className="breadcrumbs"><span className="breadcrumb-light">MUSIFY</span><span className="breadcrumb-slash">/</span><span>{section === 'discover' ? 'DISCOVER' : section === 'liked' ? 'SAVED SOUNDS' : 'YOUR PLAYLIST'}</span></div>
        <label className="search-box"><Icon name="search" size={18} /><input ref={searchRef} value={query} onChange={(event) => { setQuery(event.target.value); if (section !== 'discover') { setSection('discover'); setActivePlaylistId(''); } }} placeholder="Search tracks, artists, moods…" aria-label="Search music" />{query && <button className="search-clear" onClick={() => setQuery('')} aria-label="Clear search"><Icon name="close" size={15} /></button>}<kbd>⌘ K</kbd></label>
        <div className="profile-orb" aria-label="Musify listener">m</div>
      </header>

      <div className="page-scroll">
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-spark"><Icon name="spark" size={13} /></span> YOUR SOUND, IN ITS OWN ORBIT</div>
            <h1>Find your<br /><em>frequency.</em></h1>
            <p>Independent music for wherever your mind wanders. Curated by feeling, discovered on your terms.</p>
            <button className="hero-button" onClick={() => firstTrack && playTrack(firstTrack, visibleTracks)} disabled={!firstTrack}><span><Icon name="play" size={15} /></span>Listen to the feeling</button>
            <div className="hero-footnote"><span className="live-dot" />{loading ? 'Tuning in to Jamendo' : `${tracks.length} tracks in your orbit`}<span className="foot-separator">·</span>Independent artists, always</div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="orbit orbit-a" /><div className="orbit orbit-b" /><div className="orbit orbit-c" />
            <div className="hero-disc"><div className="disc-grooves" />{firstTrack?.cover ? <img src={firstTrack.cover} alt="" /> : <div className="disc-center"><Icon name="spark" size={25} /></div>}<span className="disc-hole" /></div>
            <div className="art-star star-a">✳</div><div className="art-star star-b">✦</div><div className="art-star star-c">·</div>
            <div className="art-label"><span>NOW IN ROTATION</span><strong>{firstTrack?.title || 'A new world awaits'}</strong><small>{firstTrack?.artist || 'Jamendo discovery'}</small></div>
          </div>
          <div className="hero-index">01 <span>/</span> 04</div>
        </section>

        <section className="mood-section">
          <div className="section-topline"><div><span className="section-kicker">FOLLOW A FEELING</span><h2>Choose your atmosphere</h2></div><span className="section-aside">A moment can have a sound.</span></div>
          <div className="mood-chips" role="tablist" aria-label="Choose a music mood">
            {MOODS.map((item, index) => <button key={item.name} role="tab" aria-selected={mood.name === item.name} className={`${mood.name === item.name ? 'mood-chip chosen' : 'mood-chip'} mood-${index}`} onClick={() => { setMood(item); setSection('discover'); setActivePlaylistId(''); }}><span className="mood-icon">{['✳','☾','◉','✺','✿','⌁','✧'][index]}</span>{item.name}</button>)}
          </div>
        </section>

        <section className="tracks-section">
          <div className="section-topline tracks-heading"><div><span className="section-kicker">{section === 'discover' ? 'A SIGNAL FROM THE UNIVERSE' : section === 'liked' ? 'KEPT CLOSE' : 'MADE BY YOU'}</span><h2>{title}</h2><p className="section-description">{subtitle}</p></div>{section === 'discover' && <span className="track-total">{loading ? 'LOADING' : `${visibleTracks.length} TRACKS`} <span className="total-dot">✦</span></span>}</div>

          {loading && !tracks.length && <div className="state-panel"><div className="loader-orbit"><span /><i /></div><strong>Finding your frequency</strong><p>Gathering sounds from independent artists…</p></div>}
          {!loading && error && <div className="state-panel error-panel"><span className="error-orb">!</span><strong>The signal slipped away</strong><p>{error}</p><button className="text-action" onClick={() => { setMood({ ...mood }); }}>Try again <Icon name="arrow" size={15} /></button></div>}
          {!loading && !error && !visibleTracks.length && <div className="state-panel"><div className="empty-symbol"><Icon name={section === 'liked' ? 'heart' : 'disc'} size={25} /></div><strong>{section === 'liked' ? 'Nothing saved just yet' : section === 'playlist' ? 'This playlist is still a blank canvas' : 'No tracks found in this orbit'}</strong><p>{section === 'discover' ? 'Try another search or choose a different atmosphere.' : 'When a track finds you, tap the heart or add it to a playlist.'}</p>{section !== 'discover' && <button className="text-action" onClick={() => setSection('discover')}>Explore sounds <Icon name="arrow" size={15} /></button>}</div>}

          {!!visibleTracks.length && <div className="track-table">
            <div className="track-table-head"><span>#</span><span>TRACK / ARTIST</span><span>ALBUM</span><span>TIME</span><span /></div>
            {visibleTracks.map((track, index) => <div key={track.id} className={`track-row ${currentTrack?.id === track.id ? 'is-current' : ''}`}>
              <button className="row-play" onClick={() => currentTrack?.id === track.id ? togglePlayback() : playTrack(track, visibleTracks)} aria-label={currentTrack?.id === track.id && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}><span className="row-number">{String(index + 1).padStart(2, '0')}</span><span className="row-play-icon"><Icon name={currentTrack?.id === track.id && isPlaying ? 'pause' : 'play'} size={15} /></span></button>
              <div className="track-identity"><Cover track={track} className="track-cover" /><div className="track-names"><strong>{track.title}</strong><span>{track.artist}</span></div></div>
              <span className="track-album">{track.album}</span>
              <span className="track-duration">{formatTime(track.duration)}</span>
              <div className="track-actions"><button className={`icon-button heart-button ${isLiked(track) ? 'hearted' : ''}`} onClick={() => toggleLike(track)} aria-label={isLiked(track) ? 'Remove from liked tracks' : 'Like track'} title={isLiked(track) ? 'Remove from liked tracks' : 'Like track'}><Icon name="heart" size={17} /></button><div className="more-wrap"><button className="icon-button" onClick={() => setMenuTrackId(menuTrackId === track.id ? '' : track.id)} aria-label="More track options"><Icon name="more" size={19} /></button>{menuTrackId === track.id && <div className="track-menu"><button onClick={() => { setQueue(visibleTracks); setMenuTrackId(''); }}>Add to queue</button>{playlists.length ? <div className="menu-divider" /> : null}{playlists.map((playlist) => <button key={playlist.id} onClick={() => addToPlaylist(playlist.id, track)}>Add to {playlist.name}</button>)}{!playlists.length && <button onClick={() => { setMenuTrackId(''); setPlaylistModal(true); }}>Create a playlist…</button>}<div className="menu-divider" /><a href={track.license || track.shareUrl || 'https://www.jamendo.com/'} target="_blank" rel="noreferrer">{track.license ? 'View track license' : 'Track details & license'} <Icon name="arrow" size={13} /></a></div>}</div></div>
            </div>)}
          </div>}
          {!loading && !error && section === 'discover' && <p className="catalog-note">Music via Jamendo. Track licenses vary; tap <Icon name="more" size={13} /> for the license or track details.</p>}
        </section>

        <footer className="page-footer"><span>MADE FOR THE FEELING BETWEEN THE NOTES</span><span>© MUSIFY 2026 <i>✳</i></span></footer>
      </div>
    </main>

    <aside className="right-rail">
      <div className="rail-heading"><div><span className="section-kicker">YOUR SESSION</span><h2>In this moment</h2></div><span className="rail-live"><span /> LIVE</span></div>
      <div className="now-card">
        <div className="now-art-wrap"><div className="now-halo" /><Cover track={currentTrack || firstTrack} className="now-cover" /><div className="now-card-label"><Icon name="spark" size={12} /> ON YOUR FREQUENCY</div></div>
        <div className="now-info"><div className="now-meta">{currentTrack ? 'NOW PLAYING' : 'READY WHEN YOU ARE'}</div><strong>{currentTrack?.title || 'The world, tuned to you'}</strong><span>{currentTrack?.artist || 'Choose a track to begin'}</span></div>
        <div className="rail-progress"><span style={{ width: `${progressPercent}%` }} /></div><div className="rail-time"><span>{formatTime(progress)}</span><span>{formatTime(duration || currentTrack?.duration)}</span></div>
        <div className="rail-controls"><button className="icon-button" aria-label="Previous track" onClick={() => playRelative(-1)} disabled={!queue.length}><Icon name="previous" size={17} /></button><button className="rail-play" aria-label={isPlaying ? 'Pause' : 'Play'} onClick={togglePlayback}><Icon name={isPlaying ? 'pause' : 'play'} size={19} /></button><button className="icon-button" aria-label="Next track" onClick={() => playRelative(1)} disabled={!queue.length}><Icon name="next" size={17} /></button></div>
        {playbackError && <p className="playback-error">{playbackError}</p>}
      </div>
      <div className="queue-card"><div className="queue-title"><div><Icon name="queue" size={16} /><strong>Up next</strong></div><span>{queue.length || visibleTracks.length}</span></div><div className="queue-list">{(queue.length ? queue : visibleTracks).slice(Math.max(activeTrackIndex, 0) + (currentTrack ? 1 : 0), Math.max(activeTrackIndex, 0) + (currentTrack ? 4 : 3)).map((track) => <button key={track.id} className="queue-item" onClick={() => playTrack(track, queue.length ? queue : visibleTracks)}><Cover track={track} className="queue-cover" /><span><strong>{track.title}</strong><small>{track.artist}</small></span><Icon name="play" size={13} /></button>)}{!(queue.length || visibleTracks.length) && <p className="queue-empty">Your next discovery is only a search away.</p>}</div></div>
      <div className="rail-note"><div className="rail-note-art"><span>✳</span></div><div><span className="section-kicker">A NOTE ON THE MUSIC</span><p>Every track here comes from an independent artist. Listen, explore, and follow the license attached to each sound.</p></div></div>
    </aside>

    <div className="player-bar">
      <div className="player-track"><Cover track={currentTrack} className="player-cover" /><div className="player-track-copy"><strong>{currentTrack?.title || 'Let a sound find you'}</strong><span>{currentTrack?.artist || 'Pick any track to begin listening'}</span></div><button className={`icon-button player-heart ${currentTrack && isLiked(currentTrack) ? 'hearted' : ''}`} aria-label="Like now playing" disabled={!currentTrack} onClick={() => currentTrack && toggleLike(currentTrack)}><Icon name="heart" size={17} /></button></div>
      <div className="player-center"><div className="player-controls"><button aria-label="Previous track" disabled={!queue.length} onClick={() => playRelative(-1)}><Icon name="previous" size={16} /></button><button className="player-main-play" aria-label={isPlaying ? 'Pause' : 'Play'} onClick={togglePlayback}><Icon name={isPlaying ? 'pause' : 'play'} size={17} /></button><button aria-label="Next track" disabled={!queue.length} onClick={() => playRelative(1)}><Icon name="next" size={16} /></button></div><div className="player-seek"><span>{formatTime(progress)}</span><input type="range" min="0" max={duration || 1} value={Math.min(progress, duration || 1)} onChange={(event) => { const value = Number(event.target.value); setProgress(value); if (audioRef.current) audioRef.current.currentTime = value; }} aria-label="Seek track" style={{ '--range-progress': `${progressPercent}%` }} /><span>{formatTime(duration || currentTrack?.duration)}</span></div></div>
      <div className="player-volume"><Icon name="volume" size={18} /><input type="range" min="0" max="1" step="0.01" value={volume} onChange={(event) => setVolume(Number(event.target.value))} aria-label="Volume" style={{ '--range-progress': `${volume * 100}%` }} /><button className="icon-button volume-queue" aria-label="Show queue"><Icon name="queue" size={17} /></button></div>
    </div>
    <audio ref={audioRef} onTimeUpdate={(event) => setProgress(event.currentTarget.currentTime)} onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || currentTrack?.duration || 0)} onEnded={() => playRelative(1)} onError={() => { if (currentTrack) { setIsPlaying(false); setPlaybackError('This track is unavailable right now. Choose another from the catalog.'); } }} />

    {playlistModal && <div className="modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setPlaylistModal(false); }}><form className="playlist-modal" onSubmit={createPlaylist}><button type="button" className="icon-button modal-close" onClick={() => setPlaylistModal(false)} aria-label="Close"><Icon name="close" /></button><div className="modal-icon"><Icon name="disc" size={22} /></div><span className="section-kicker">MAKE A LITTLE WORLD</span><h2>Create a playlist</h2><p>Give your collection a name. Add tracks as you discover them.</p><label htmlFor="playlist-name">PLAYLIST NAME</label><input autoFocus id="playlist-name" value={playlistName} onChange={(event) => setPlaylistName(event.target.value)} placeholder="e.g. Sunday in slow motion" maxLength={40} required /><button type="submit" className="hero-button">Create playlist <Icon name="arrow" size={15} /></button></form></div>}
  </div>;
}

export default App;
