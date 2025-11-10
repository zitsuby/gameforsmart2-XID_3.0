"use client";

import { useState, useEffect } from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ChevronDown,
  ChevronUp,
  Music,
  VolumeX,
  Volume2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { motion, AnimatePresence } from "framer-motion";

interface FloatingMusicPlayerProps {
  isPlaying: boolean;
  onPlayPause: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onVolumeChange: (volume: number) => void;
  onSeek?: (time: number) => void;
  volume: number;
  currentTrack: number;
  totalTracks: number;
  trackName?: string;
  artistName?: string;
  audioRef?: React.RefObject<HTMLAudioElement | null>;
}

export function FloatingMusicPlayer({
  isPlaying,
  onPlayPause,
  onNext,
  onPrevious,
  onVolumeChange,
  onSeek,
  volume,
  currentTrack,
  totalTracks,
  trackName = "Game Music",
  artistName = "GameforSmart",
  audioRef,
}: FloatingMusicPlayerProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showVolumeSlider, setShowVolumeSlider] = useState(false);
  const [isDraggingVolume, setIsDraggingVolume] = useState(false);
  const [isDraggingProgress, setIsDraggingProgress] = useState(false);

  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [constraints, setConstraints] = useState({
    left: -1000,
    right: 10,
    top: -500,
    bottom: 10,
  });

  // Set volume default 100% saat pertama kali load
  useEffect(() => {
    if (volume < 0.9) {
      onVolumeChange(1.0); // Set default volume to 100%
    }
  }, []);

  // Update constraints when window resizes
  useEffect(() => {
    const updateConstraints = () => {
      if (typeof window !== "undefined") {
        setConstraints({
          left: -window.innerWidth + 330, // Leave 330px visible from left (full player width)
          right: 10, // 10px margin from right
          top: -window.innerHeight + 280, // Leave 280px visible from top (full player height)
          bottom: 10, // 10px margin from bottom
        });
      }
    };

    updateConstraints();
    window.addEventListener("resize", updateConstraints);

    return () => {
      window.removeEventListener("resize", updateConstraints);
    };
  }, []);

  // Update progress musik
  useEffect(() => {
    if (!audioRef?.current) return;

    const audio = audioRef.current;

    const updateTime = () => {
      setCurrentTime(audio.currentTime);
    };

    const updateDuration = () => {
      setDuration(audio.duration || 0);
    };

    audio.addEventListener("timeupdate", updateTime);
    audio.addEventListener("loadedmetadata", updateDuration);
    audio.addEventListener("durationchange", updateDuration);

    return () => {
      audio.removeEventListener("timeupdate", updateTime);
      audio.removeEventListener("loadedmetadata", updateDuration);
      audio.removeEventListener("durationchange", updateDuration);
    };
  }, [audioRef]);

  const handleVolumeClick = () => {
    setShowVolumeSlider(!showVolumeSlider);
  };

  const handleVolumeChange = (newVolume: number) => {
    const clampedVolume = Math.max(0, Math.min(1, newVolume));
    onVolumeChange(clampedVolume);
    setIsMuted(clampedVolume === 0);
  };

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (duration === 0) return;

    e.stopPropagation();
    e.preventDefault();

    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const progressWidth = rect.width;
    const clickPercentage = Math.max(0, Math.min(1, clickX / progressWidth));
    const newTime = clickPercentage * duration;

    // Direct seek using audioRef if available
    if (audioRef?.current) {
      audioRef.current.currentTime = newTime;
      setCurrentTime(newTime);
    }

    // Also call onSeek callback if provided
    if (onSeek) {
      onSeek(newTime);
    }
  };

  // Close volume slider when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest("[data-volume-control]")) {
        setShowVolumeSlider(false);
        setIsDraggingVolume(false); // Reset dragging state
      }
      if (!target.closest("[data-progress-control]")) {
        setIsDraggingProgress(false); // Reset progress dragging state
      }
    };

    if (showVolumeSlider || isDraggingProgress) {
      document.addEventListener("mousedown", handleClickOutside);
      return () =>
        document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [showVolumeSlider, isDraggingProgress]);

  const formatTime = (time: number) => {
    if (isNaN(time)) return "0:00";
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
  };

  const getTrackTitle = () => {
    return trackName || `Lagu ${currentTrack + 1}`;
  };

  const handleToggleVisibility = () => {
    if (isVisible) {
      setIsVisible(false);
    } else {
      setIsVisible(true);
      setIsMinimized(false); // Saat dimunculkan, tampilkan dalam mode expanded
    }
  };

  const handleToggleMinimize = () => {
    setIsMinimized(!isMinimized);
  };

  // Variants untuk animasi
  const playerVariants = {
    hidden: {
      x: "100%",
      opacity: 0,
      transition: {
        type: "spring",
        stiffness: 300,
        damping: 30,
      },
    },
    visible: {
      x: "0%",
      opacity: 1,
      transition: {
        type: "spring",
        stiffness: 300,
        damping: 30,
      },
    },
  };

  const contentVariants = {
    minimized: {
      height: "auto",
      opacity: 1,
      transition: {
        type: "spring" as const,
        stiffness: 300,
        damping: 25,
        opacity: { duration: 0.2 },
      },
    },
    expanded: {
      height: "auto",
      opacity: 1,
      transition: {
        type: "spring" as const,
        stiffness: 300,
        damping: 25,
        opacity: { duration: 0.2 },
      },
    },
  };

  return (
    <>
      {/* Toggle Button - Selalu terlihat di kanan bawah saat player tersembunyi */}
      <AnimatePresence>
        {!isVisible && (
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{
              type: "spring",
              stiffness: 400,
              damping: 25,
            }}
            className="fixed bottom-4 right-4 z-50"
          >
            <Button
              onClick={handleToggleVisibility}
              className="w-14 h-14 rounded-full bg-gradient-to-r from-purple-500 to-blue-600 hover:from-purple-600 hover:to-blue-700 text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105"
            >
              <Music className="w-6 h-6" />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Music Player */}
      <AnimatePresence>
        {isVisible && (
          <motion.div
            drag={!isDraggingVolume && !isDraggingProgress}
            dragMomentum={false}
            dragElastic={0.05}
            dragConstraints={constraints}
            initial={{
              x: position.x,
              y: position.y,
              opacity: 0,
              scale: 0.8,
            }}
            animate={{
              x: position.x,
              y: position.y,
              opacity: 1,
              scale: 1,
            }}
            exit={{
              opacity: 0,
              scale: 0.8,
              transition: { duration: 0.2 },
            }}
            onDragStart={(event, info) => {
              // Prevent drag if clicking on volume control area or progress bar
              const target = event.target as HTMLElement;
              if (
                target.closest("[data-volume-control]") ||
                target.closest("[data-progress-control]")
              ) {
                return false;
              }
            }}
            onDrag={(event, info) => {
              // Real-time position check during drag
              const currentX = position.x + info.offset.x;
              const currentY = position.y + info.offset.y;

              // If going out of bounds, snap back
              if (
                currentX < constraints.left ||
                currentX > constraints.right ||
                currentY < constraints.top ||
                currentY > constraints.bottom
              ) {
                return false; // Cancel this drag movement
              }
            }}
            onDragEnd={(event, info) => {
              const newX = position.x + info.offset.x;
              const newY = position.y + info.offset.y;

              // Ensure position stays within constraints with extra safety margin
              const clampedX = Math.max(
                constraints.left + 5,
                Math.min(constraints.right - 5, newX)
              );
              const clampedY = Math.max(
                constraints.top + 5,
                Math.min(constraints.bottom - 5, newY)
              );

              setPosition({
                x: clampedX,
                y: clampedY,
              });
            }}
            className="fixed bottom-4 right-4 z-50 cursor-move"
            style={{
              x: position.x,
              y: position.y,
            }}
            transition={{
              type: "spring",
              stiffness: 300,
              damping: 30,
            }}
          >
            <motion.div
              layout
              className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/20 overflow-hidden min-w-[280px] max-w-[320px]"
              whileHover={{ scale: 1.02 }}
              transition={{ type: "spring", stiffness: 400, damping: 25 }}
            >
              {/* Header dengan tombol minimize dan close */}
              <div className="flex items-center justify-between p-3 bg-gradient-to-r from-purple-500/10 to-blue-500/10 border-b border-white/10">
                <div
                  className="flex items-center gap-2 flex-1 cursor-move"
                  data-drag-handle
                >
                  <div className="w-2 h-2 bg-red-400 rounded-full"></div>
                  <div className="w-2 h-2 bg-yellow-400 rounded-full"></div>
                  <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                </div>
                <div
                  className="flex items-center gap-1"
                  style={{ pointerEvents: "auto" }}
                >
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleMinimize();
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="h-6 w-6 p-0 text-gray-600 hover:text-gray-800 hover:bg-gray-200/50 cursor-pointer"
                    style={{ pointerEvents: "auto" }}
                  >
                    {isMinimized ? (
                      <ChevronUp className="w-3 h-3" />
                    ) : (
                      <ChevronDown className="w-3 h-3" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleVisibility();
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="h-6 w-6 p-0 text-gray-600 hover:text-gray-800 hover:bg-gray-200/50 cursor-pointer"
                    style={{ pointerEvents: "auto" }}
                  >
                    ✕
                  </Button>
                </div>
              </div>

              <AnimatePresence mode="wait">
                {!isMinimized ? (
                  <motion.div
                    key="expanded"
                    variants={contentVariants}
                    initial="minimized"
                    animate="expanded"
                    exit="minimized"
                    className="p-4"
                    style={{ pointerEvents: "auto", cursor: "default" }}
                  >
                    {/* Album Cover dan Track Info */}
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-blue-600 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg">
                        <Music className="w-6 h-6 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-gray-800 font-semibold text-sm truncate">
                          {getTrackTitle()}
                        </h3>
                        <p className="text-gray-600 text-xs truncate">
                          {currentTrack + 1}/{totalTracks}
                        </p>
                      </div>
                    </div>

                    {/* Controls */}
                    <div className="flex items-center justify-center gap-2 mb-4">
                      {/* Previous */}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPrevious();
                        }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                        }}
                        className="h-10 w-10 p-0 text-gray-600 hover:text-gray-800 hover:bg-gray-200/50 rounded-full cursor-pointer"
                        style={{ pointerEvents: "auto" }}
                      >
                        <SkipBack className="w-4 h-4" />
                      </Button>

                      {/* Play/Pause */}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPlayPause();
                        }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                        }}
                        className="h-12 w-12 p-0 bg-gradient-to-r from-purple-500 to-blue-600 hover:from-purple-600 hover:to-blue-700 text-white rounded-full shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105 cursor-pointer"
                        style={{ pointerEvents: "auto" }}
                      >
                        {isPlaying ? (
                          <Pause className="w-5 h-5" />
                        ) : (
                          <Play className="w-5 h-5 ml-0.5" />
                        )}
                      </Button>

                      {/* Next */}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          onNext();
                        }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                        }}
                        className="h-10 w-10 p-0 text-gray-600 hover:text-gray-800 hover:bg-gray-200/50 rounded-full cursor-pointer"
                        style={{ pointerEvents: "auto" }}
                      >
                        <SkipForward className="w-4 h-4" />
                      </Button>
                    </div>

                    {/* Time Display, Progress Bar & Volume Control - All in one row */}
                    <div className="flex items-center gap-3 pt-3 border-t border-gray-200/50">
                      {/* Combined Time Display */}
                      <div className="text-xs text-gray-600 font-mono min-w-[65px] text-left">
                        {formatTime(currentTime)} / {formatTime(duration)}
                      </div>

                      {/* Progress Bar - Takes remaining space */}
                      <div className="flex-1">
                        <div
                          className="w-full bg-gray-200 rounded-full h-1 cursor-pointer relative group"
                          data-progress-control
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            setIsDraggingProgress(true);

                            // Handle initial click
                            handleProgressClick(e);

                            const rect =
                              e.currentTarget.getBoundingClientRect();

                            const handleMouseMove = (moveEvent: MouseEvent) => {
                              moveEvent.stopPropagation();
                              moveEvent.preventDefault();

                              const clickX = moveEvent.clientX - rect.left;
                              const progressWidth = rect.width;
                              const clickPercentage = Math.max(
                                0,
                                Math.min(1, clickX / progressWidth)
                              );
                              const newTime = clickPercentage * duration;

                              // Direct seek using audioRef if available
                              if (audioRef?.current && duration > 0) {
                                audioRef.current.currentTime = newTime;
                                setCurrentTime(newTime);
                              }

                              // Also call onSeek callback if provided
                              if (onSeek) {
                                onSeek(newTime);
                              }
                            };

                            const handleMouseUp = () => {
                              setIsDraggingProgress(false);
                              document.removeEventListener(
                                "mousemove",
                                handleMouseMove
                              );
                              document.removeEventListener(
                                "mouseup",
                                handleMouseUp
                              );
                            };

                            document.addEventListener(
                              "mousemove",
                              handleMouseMove
                            );
                            document.addEventListener("mouseup", handleMouseUp);
                          }}
                        >
                          <div
                            className="h-1 bg-gradient-to-r from-purple-500 to-blue-600 rounded-full transition-all duration-300 ease-out"
                            style={{
                              width:
                                duration > 0
                                  ? `${(currentTime / duration) * 100}%`
                                  : "0%",
                            }}
                          ></div>
                          {/* Progress bar hover indicator */}
                          <div className="absolute inset-0 bg-purple-300/30 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-200"></div>

                          {/* Progress handle (visible on hover/drag) */}
                          <div
                            className="absolute w-3 h-3 bg-white border-2 border-purple-500 rounded-full shadow-md transform -translate-y-1/2 -translate-x-1/2 transition-all duration-200 opacity-0 group-hover:opacity-100 z-10"
                            style={{
                              left:
                                duration > 0
                                  ? `${(currentTime / duration) * 100}%`
                                  : "0%",
                              top: "50%",
                            }}
                          ></div>
                        </div>
                      </div>

                      {/* Volume Control */}
                      <div className="relative" data-volume-control>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleVolumeClick();
                          }}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                          }}
                          className="h-7 w-7 p-0 text-gray-600 hover:text-gray-800 hover:bg-gray-200/50 rounded-full flex-shrink-0 cursor-pointer"
                          style={{ pointerEvents: "auto" }}
                        >
                          {volume === 0 ? (
                            <VolumeX className="w-3 h-3" />
                          ) : volume < 0.5 ? (
                            <Volume2 className="w-3 h-3" />
                          ) : (
                            <Volume2 className="w-3 h-3" />
                          )}
                        </Button>

                        {/* Volume Slider Popup */}
                        <AnimatePresence>
                          {showVolumeSlider && (
                            <motion.div
                              initial={{ opacity: 0, scale: 0.9, y: 10 }}
                              animate={{ opacity: 1, scale: 1, y: 0 }}
                              exit={{ opacity: 0, scale: 0.9, y: 10 }}
                              transition={{ duration: 0.15 }}
                              className="absolute bottom-full right-0 mb-1 bg-white/95 backdrop-blur-xl rounded-lg shadow-xl border border-white/20 p-2 min-w-[45px]"
                              style={{ pointerEvents: "auto" }}
                              data-no-drag
                              onMouseDown={(e) => e.stopPropagation()}
                              onPointerDown={(e) => e.stopPropagation()}
                            >
                              <div
                                className="flex flex-col items-center gap-1.5"
                                data-volume-control
                              >
                                {/* Volume Label 100 */}
                                <div className="text-[10px] text-gray-600 font-mono leading-none">
                                  100
                                </div>

                                {/* Vertical Volume Slider */}
                                <div
                                  className="relative h-16 w-1 bg-gray-200 rounded-full"
                                  data-volume-control
                                  onMouseDown={(e) => {
                                    e.stopPropagation();
                                    e.preventDefault();
                                    setIsDraggingVolume(true);

                                    // Allow clicking directly on slider track
                                    const rect =
                                      e.currentTarget.getBoundingClientRect();
                                    const y = e.clientY - rect.top;
                                    const sliderHeight = rect.height;
                                    const newVolume = Math.max(
                                      0,
                                      Math.min(1, 1 - y / sliderHeight)
                                    );
                                    handleVolumeChange(newVolume);

                                    // Start dragging on the track
                                    const handleMouseMove = (
                                      moveEvent: MouseEvent
                                    ) => {
                                      moveEvent.stopPropagation();
                                      moveEvent.preventDefault();
                                      const newY = moveEvent.clientY - rect.top;
                                      const newVol = Math.max(
                                        0,
                                        Math.min(1, 1 - newY / sliderHeight)
                                      );
                                      handleVolumeChange(newVol);
                                    };

                                    const handleMouseUp = () => {
                                      setIsDraggingVolume(false);
                                      document.removeEventListener(
                                        "mousemove",
                                        handleMouseMove
                                      );
                                      document.removeEventListener(
                                        "mouseup",
                                        handleMouseUp
                                      );
                                    };

                                    document.addEventListener(
                                      "mousemove",
                                      handleMouseMove
                                    );
                                    document.addEventListener(
                                      "mouseup",
                                      handleMouseUp
                                    );
                                  }}
                                >
                                  <div
                                    className="absolute bottom-0 w-full bg-gradient-to-t from-purple-500 to-blue-600 rounded-full transition-all duration-200"
                                    style={{
                                      height: `${volume * 100}%`,
                                    }}
                                  ></div>

                                  {/* Volume Slider Handle */}
                                  <div
                                    className="absolute w-2.5 h-2.5 bg-white border-2 border-purple-500 rounded-full shadow-md transform -translate-x-1/2 left-1/2 transition-all duration-200 hover:scale-110 z-10"
                                    style={{
                                      bottom: `${volume * 100}%`,
                                      transform: `translate(-50%, 50%)`,
                                    }}
                                    data-volume-control
                                    onMouseDown={(e) => {
                                      e.stopPropagation();
                                      e.preventDefault();
                                      setIsDraggingVolume(true);

                                      const slider =
                                        e.currentTarget.parentElement!;
                                      const rect =
                                        slider.getBoundingClientRect();

                                      const handleMouseMove = (
                                        moveEvent: MouseEvent
                                      ) => {
                                        moveEvent.stopPropagation();
                                        moveEvent.preventDefault();
                                        const y = moveEvent.clientY - rect.top;
                                        const sliderHeight = rect.height;
                                        const newVolume = Math.max(
                                          0,
                                          Math.min(1, 1 - y / sliderHeight)
                                        );
                                        handleVolumeChange(newVolume);
                                      };

                                      const handleMouseUp = () => {
                                        setIsDraggingVolume(false);
                                        document.removeEventListener(
                                          "mousemove",
                                          handleMouseMove
                                        );
                                        document.removeEventListener(
                                          "mouseup",
                                          handleMouseUp
                                        );
                                      };

                                      document.addEventListener(
                                        "mousemove",
                                        handleMouseMove
                                      );
                                      document.addEventListener(
                                        "mouseup",
                                        handleMouseUp
                                      );
                                    }}
                                  ></div>
                                </div>

                                {/* Volume Label 0 */}
                                <div className="text-[10px] text-gray-600 font-mono leading-none">
                                  0
                                </div>

                                {/* Current Volume Percentage */}
                                <div className="text-[10px] text-gray-800 font-semibold bg-gray-100 px-1.5 py-0.5 rounded text-center min-w-[28px]">
                                  {Math.round(volume * 100)}%
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="minimized"
                    variants={contentVariants}
                    initial="expanded"
                    animate="minimized"
                    exit="expanded"
                    className="p-3"
                    style={{ pointerEvents: "auto", cursor: "default" }}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
                        <Music className="w-4 h-4 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-gray-800 font-medium text-xs truncate">
                          {getTrackTitle()}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onPrevious();
                          }}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                          }}
                          className="h-7 w-7 p-0 text-gray-600 hover:text-gray-800 hover:bg-gray-200/50 rounded-full cursor-pointer"
                          style={{ pointerEvents: "auto" }}
                        >
                          <SkipBack className="w-3 h-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onPlayPause();
                          }}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                          }}
                          className="h-8 w-8 p-0 bg-gradient-to-r from-purple-500 to-blue-600 hover:from-purple-600 hover:to-blue-700 text-white rounded-full cursor-pointer"
                          style={{ pointerEvents: "auto" }}
                        >
                          {isPlaying ? (
                            <Pause className="w-3 h-3" />
                          ) : (
                            <Play className="w-3 h-3 ml-0.5" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onNext();
                          }}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                          }}
                          className="h-7 w-7 p-0 text-gray-600 hover:text-gray-800 hover:bg-gray-200/50 rounded-full cursor-pointer"
                          style={{ pointerEvents: "auto" }}
                        >
                          <SkipForward className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
