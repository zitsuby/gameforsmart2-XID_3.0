# Modern Music Player - Panduan Penggunaan

## Overview
Modern Music Player adalah komponen musik yang telah diperbaharui dengan design yang sesuai dengan gambar referensi. Komponen ini menampilkan antarmuka yang elegan dengan background hitam dan fitur-fitur lengkap seperti music player modern pada umumnya.

## Fitur-Fitur

### ✨ Design Modern
- Background hitam/gelap dengan blur effect
- Album cover dengan design gradien purple
- Progress bar yang smooth dan responsif
- Button controls dengan hover effects
- Typography yang jelas dan readable

### 🎵 Fitur Audio
- Play/Pause music
- Skip to next/previous track
- Volume control dengan slider
- Progress tracking real-time
- Duration display (current time / total time)
- Auto-play next track ketika lagu selesai

### 📱 Responsive Design
- Optimized untuk desktop dan mobile
- Hidden elements di mobile untuk space efficiency
- Touch-friendly controls di mobile
- Adaptive sizing berdasarkan screen size

### ❤️ Interactive Elements
- Heart button untuk favorite (toggle on/off)
- Hover effects pada semua buttons
- Smooth transitions dan animations

## Struktur File

### Komponen Utama
- `components/ui/modern-music-player.tsx` - Komponen musik player utama
- `hooks/use-game-audio.tsx` - Hook untuk mengelola audio dan playlist
- `app/globals.css` - Custom CSS untuk styling slider dan touch support

### Integrasi
- `app/game/[id]/page.tsx` - Halaman game yang menggunakan music player

## Cara Penggunaan

### 1. Import Komponen
```typescript
import { ModernMusicPlayer } from "@/components/ui/modern-music-player";
import { useGameAudio } from "@/hooks/use-game-audio";
```

### 2. Setup Audio Hook
```typescript
const [isAudioPlaying, setIsAudioPlaying] = useState(false);
const [audioVolume, setAudioVolume] = useState(0.3);

const gameAudio = useGameAudio({
  isPlaying: isAudioPlaying,
  volume: audioVolume,
});
```

### 3. Render Komponen
```typescript
<ModernMusicPlayer
  isPlaying={isAudioPlaying}
  onPlayPause={() => setIsAudioPlaying(!isAudioPlaying)}
  onNext={gameAudio.nextTrack}
  onPrevious={gameAudio.prevTrack}
  onVolumeChange={setAudioVolume}
  volume={audioVolume}
  currentTrack={gameAudio.currentTrack}
  totalTracks={gameAudio.totalTracks}
  trackName={gameAudio.getCurrentTrackName()}
  artistName="GameForSmart Soundtrack"
  audioRef={gameAudio.audioRef}
/>
```

## Playlist Musik

Saat ini aplikasi mendukung 4 track musik:
1. **Game Music 1** - `/sounds/game-music[1].mp3`
2. **Game Music 2** - `/sounds/game-music[2].mp3` 
3. **Game Music 3** - `/sounds/game-music[3].mp3`
4. **Windah Basudara** - `/sounds/windahbasudara.mp3`

## Responsive Behavior

### Desktop (≥640px)
- Full feature set dengan semua controls visible
- Heart button dan volume slider ditampilkan
- Artist name ditampilkan
- Larger touch targets

### Mobile (<640px)
- Compact layout dengan prioritas pada essential controls
- Heart button dan volume slider disembunyikan
- Artist name disembunyikan untuk menghemat space
- Larger touch targets untuk slider progress
- Touch-friendly controls

## Customization

### Props yang Tersedia
- `isPlaying: boolean` - Status play/pause
- `onPlayPause: () => void` - Handler untuk play/pause
- `onNext: () => void` - Handler untuk next track
- `onPrevious: () => void` - Handler untuk previous track
- `onVolumeChange: (volume: number) => void` - Handler untuk volume change
- `volume: number` - Volume level (0-1)
- `currentTrack: number` - Index track saat ini
- `totalTracks: number` - Total jumlah tracks
- `trackName?: string` - Nama track (optional)
- `artistName?: string` - Nama artist (optional)
- `coverImage?: string` - URL gambar cover (optional)
- `audioRef?: React.RefObject<HTMLAudioElement>` - Ref ke audio element

### CSS Customization
CSS custom classes tersedia di `app/globals.css` dengan prefix `.music-player` untuk styling slider dan touch behavior.

## Technical Notes

### Audio Management
- Menggunakan HTML5 Audio API
- Real-time progress tracking dengan timeupdate event
- Automatic playlist progression
- Volume control dengan mute toggle
- Error handling untuk file audio yang tidak ditemukan

### Performance
- Optimized rendering dengan proper useCallback dan useEffect
- Minimal re-renders dengan state management yang efisien
- Lazy loading untuk audio files

### Browser Support
- Chrome, Firefox, Safari, Edge
- Mobile browsers (iOS Safari, Chrome Mobile)
- Touch events untuk mobile interaction

## Troubleshooting

### Audio Tidak Berfungsi
1. Pastikan file audio tersedia di folder `/public/sounds/`
2. Check browser console untuk error messages
3. Pastikan autoplay policy browser mengizinkan audio

### Design Tidak Sesuai
1. Check apakah CSS custom sudah ter-load
2. Pastikan Tailwind classes sudah ter-compile
3. Verify responsive breakpoints di browser dev tools

---

*Dibuat untuk GameForSmart - Modern Quiz Platform*

