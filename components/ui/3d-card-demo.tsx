"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Play, Clock } from "lucide-react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";

interface GameModeData {
  id: number;
  title: string;
  description: string;
  image: string;
  badge: string;
  status: "available" | "coming_soon";
  bgGradient: string;
}

export default function ThreeDCardDemo() {
  const [currentStartIndex, setCurrentStartIndex] = useState(0);

  // Game data - 3 original cards + dummy cards for carousel
  const games: GameModeData[] = [
    {
      id: 1,
      title: "Space Quiz",
      description: "Explore the cosmos while answering challenging science questions.",
      image: "/images/spacequiz.webp",
      badge: "New",
      status: "available",
      bgGradient: "from-blue-600 to-purple-600"
    },
    {
      id: 2,
      title: "Quiz Rush",
      description: "Fast-paced quiz game with time pressure and exciting challenges.",
      image: "/images/quizrush.webp",
      badge: "Popular",
      status: "available",
      bgGradient: "from-red-500 to-pink-500"
    },
    {
      id: 3,
      title: "Crazy Race",
      description: "Race against time in this thrilling quiz racing adventure.",
      image: "/images/crazyrace.webp",
      badge: "Popular",
      status: "available",
      bgGradient: "from-purple-600 to-pink-600"
    },
    {
      id: 4,
      title: "Memory Quiz",
      description: "Test your memory skills with this challenging card matching game.",
      image: "/images/memoryquiz.webp",
      badge: "Popular",
      status: "available",
      bgGradient: "from-green-500 to-teal-500"
    },
    {
      id: 5,
      title: "Time Traveler",
      description: "Journey through different eras and historical periods while solving time-based challenges.",
      image: "",
      badge: "Coming Soon",
      status: "coming_soon",
      bgGradient: "from-blue-600 to-cyan-600"
    },
    {
      id: 6,
      title: "Ocean Explorer",
      description: "Dive deep into the mysteries of the ocean and discover marine life.",
      image: "",
      badge: "Coming Soon",
      status: "coming_soon",
      bgGradient: "from-teal-600 to-blue-600"
    },
    {
      id: 7,
      title: "Space Odyssey",
      description: "Explore the vast universe and learn about planets, stars, and galaxies.",
      image: "",
      badge: "Coming Soon",
      status: "coming_soon",
      bgGradient: "from-purple-600 to-pink-600"
    },
    {
      id: 8,
      title: "Jungle Quest",
      description: "Navigate through dense jungles and rainforests while learning about wildlife.",
      image: "",
      badge: "Coming Soon",
      status: "coming_soon",
      bgGradient: "from-green-600 to-emerald-600"
    },
    {
      id: 9,
      title: "City Builder",
      description: "Design and build your dream city while answering urban planning.",
      image: "",
      badge: "Coming Soon",
      status: "coming_soon",
      bgGradient: "from-orange-600 to-red-600"
    }
  ];

  const gameRoutes = {
    1: "https://spacequiz.gameforsmart.com",
    2: "https://quizrush.gameforsmart.com",
    3: "https://crazyrace.gameforsmart.com",
    4: "https://memoryquiz.gameforsmart.com",
  };

  // Responsive cards per view
  const getCardsPerView = () => {
    if (typeof window !== 'undefined') {
      if (window.innerWidth < 768) return 1; // Mobile: 1 card
      if (window.innerWidth < 1024) return 2; // Tablet: 2 cards
      return 3; // Desktop: 3 cards
    }
    return 3; // Default for SSR
  };

  const [cardsPerView, setCardsPerView] = useState(getCardsPerView);

  useEffect(() => {
    const handleResize = () => {
      setCardsPerView(getCardsPerView());
      setCurrentStartIndex(0); // Reset to first page on resize
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const CARDS_PER_VIEW = cardsPerView;
  const maxStartIndex = Math.max(0, games.length - CARDS_PER_VIEW);

  const nextCards = () => {
    setCurrentStartIndex((prev) => Math.min(prev + CARDS_PER_VIEW, maxStartIndex));
  };

  const prevCards = () => {
    setCurrentStartIndex((prev) => Math.max(prev - CARDS_PER_VIEW, 0));
  };

  const getVisibleGames = () => {
    return games.slice(currentStartIndex, currentStartIndex + CARDS_PER_VIEW);
  };

  const handlePlay = (gameId: number) => {
    const route = gameRoutes[gameId as keyof typeof gameRoutes];
    if (route) {
      window.open(route, '_blank');
    } else {
      console.log(`Playing game ${gameId}`);
    }
  };

  const visibleGames = getVisibleGames();

  // Single Card Component with Advanced 3D Effects - Exact copy from reference
  const GameCard = ({ game, index }: { game: GameModeData; index: number }) => {
    const [isHovering, setIsHovering] = useState(false);
    const [rotateX, setRotateX] = useState(0);
    const [rotateY, setRotateY] = useState(0);

    // Cache getBoundingClientRect to reduce reflows
    const cachedRect = React.useRef<DOMRect | null>(null);
    
    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
      if (!isHovering) return;
      
      // Use cached rect if available, only recalculate on first hover
      if (!cachedRect.current) {
        cachedRect.current = e.currentTarget.getBoundingClientRect();
      }
      
      const rect = cachedRect.current;
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const mouseX = e.clientX - centerX;
      const mouseY = e.clientY - centerY;
      
      const rotateXValue = (mouseY / (rect.height / 2)) * -10;
      const rotateYValue = (mouseX / (rect.width / 2)) * 10;
      
      setRotateX(rotateXValue);
      setRotateY(rotateYValue);
    };

    const handleMouseEnter = () => {
      setIsHovering(true);
    };

    const handleMouseLeave = () => {
      setIsHovering(false);
      setRotateX(0);
      setRotateY(0);
      // Clear cached rect on mouse leave
      cachedRect.current = null;
    };

    return (
      <div
        className="w-full max-w-[300px] mx-auto"
        style={{ perspective: "1000px" }}
      >
        <motion.div
          className="group relative bg-black overflow-hidden cursor-pointer aspect-[2/3] shadow-2xl mx-auto w-full max-w-[300px] transform-gpu"
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          onMouseEnter={handleMouseEnter}
          onClick={() => {
            // Handle card click - only for available games
            if (game.status === "available") {
              // Check if game has route configuration
              if (
                gameRoutes[
                  game.id as keyof typeof gameRoutes
                ]
              ) {
                window.open(
                  gameRoutes[
                    game.id as keyof typeof gameRoutes
                  ],
                  '_blank'
                );
              } else {
                console.log(`Playing game ${game.id}`);
              }
            }
          }}
          animate={{
            rotateX: rotateX,
            rotateY: rotateY,
            scale: isHovering ? 1.1 : 1,
            y: isHovering ? -20 : 0,
            borderRadius: isHovering ? "16px" : "0px",
          }}
          transition={{
            type: "spring",
            stiffness: 400,
            damping: 30,
            mass: 0.8,
          }}
          style={{
            transformStyle: "preserve-3d",
            transformOrigin: "center center",
          }}
        >
          {/* Dynamic Shadow Based on Tilt */}
          <motion.div
            className="absolute inset-0 pointer-events-none"
            animate={{
              boxShadow: isHovering
                ? `${rotateY * 2}px ${
                    rotateX * 2 + 30
                  }px ${
                    60 +
                    Math.abs(rotateX) +
                    Math.abs(rotateY)
                  }px rgba(0,0,0,0.4), 0 0 30px rgba(59, 130, 246, 0.3)`
                : "0 10px 30px rgba(0,0,0,0.2)",
              borderRadius: isHovering
                ? "16px"
                : "0px",
            }}
            transition={{ duration: 0.1 }}
          />

          {/* 3D Glow Ring Effect */}
          <motion.div
            className="absolute inset-0"
            animate={{
              opacity: isHovering ? 1 : 0,
              boxShadow: isHovering
                ? `0 0 0 2px rgba(59, 130, 246, 0.5), 0 0 0 4px rgba(59, 130, 246, 0.3), 0 0 0 8px rgba(147, 51, 234, 0.1)`
                : "none",
              borderRadius: isHovering
                ? "16px"
                : "0px",
            }}
            transition={{ duration: 0.3 }}
          />

              {/* Game Image with 3D Effect */}
              <motion.div
                className="relative w-full h-full"
                animate={{
                  scale: isHovering ? 1.03 : 1,
                }}
                transition={{ duration: 0.4 }}
                style={{
                  transform: `translateZ(20px)`,
                }}
              >
                {game.image ? (
                  <img
                    src={game.image}
                    alt={game.title}
                    loading={index > 0 ? "lazy" : "eager"}
                    decoding="async"
                    fetchPriority={index === 0 ? "high" : "low"}
                    className="object-cover transition-all duration-700 w-full h-full absolute inset-0"
                    width="300"
                    height="450"
                    style={{
                      filter:
                        game.status === "coming_soon"
                          ? isHovering
                            ? "brightness(0.95) contrast(1) grayscale(0.1)"
                            : "brightness(0.9) contrast(1) grayscale(0.15)"
                          : isHovering
                          ? "brightness(1.1) contrast(1.1)"
                          : "brightness(1) contrast(1)",
                      transition: "filter 0.3s ease-in-out",
                      borderRadius: isHovering
                        ? "16px"
                        : "0px",
                      contentVisibility: "auto", // Enable content-visibility for better rendering
                    }}
                  />
                ) : (
                  <div 
                    className={`w-full h-full bg-gradient-to-br ${game.bgGradient} flex items-center justify-center`}
                    style={{
                      borderRadius: isHovering ? "16px" : "0px",
                      transition: "border-radius 0.3s ease-in-out",
                    }}
                  >
                    <div className="text-white text-6xl font-bold">
                      {game.title.charAt(0)}
                    </div>
                  </div>
                )}

                {/* Image Overlay Gradient */}
                <motion.div
                  className="absolute inset-0 bg-gradient-to-br from-blue-500/10 via-transparent to-purple-500/10"
                  animate={{
                    opacity: isHovering ? 0.3 : 0,
                    borderRadius: isHovering
                      ? "16px"
                      : "0px",
                  }}
                  transition={{ duration: 0.3 }}
                />

            {/* Coming Soon Overlay */}
            {game.status === "coming_soon" && (
              <motion.div
                className="absolute inset-0 bg-black/20 backdrop-blur-[0.5px] flex items-center justify-center"
                animate={{
                  borderRadius: isHovering
                    ? "16px"
                    : "0px",
                }}
              >
                <motion.div
                  className="bg-orange-500/90 backdrop-blur-md rounded-2xl px-4 py-2 text-white font-bold text-sm shadow-2xl border border-orange-300/30"
                  animate={{
                    scale: [1, 1.05, 1],
                    y: [0, -2, 0],
                  }}
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                >
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    <span>Coming Soon</span>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </motion.div>

          {/* Badge with 3D Float Effect */}
          <motion.div
            className="absolute top-4 right-4 z-10"
            animate={{
              scale: isHovering ? 1.1 : 1,
              rotateZ: isHovering ? -5 : 0,
            }}
            style={{
              transform: `translateZ(40px)`,
            }}
            transition={{
              type: "spring",
              stiffness: 400,
              damping: 20,
            }}
          >
            <motion.span
              className={`px-3 py-1 rounded-2xl text-xs font-semibold backdrop-blur-md border shadow-xl ${
                game.status === "coming_soon"
                  ? "bg-gray-500/80 text-gray-100 border-gray-400/30 shadow-gray-500/50"
                  : game.badge === "Popular"
                  ? "bg-red-500/90 text-white border-red-400/30 shadow-red-500/50"
                  : game.badge === "New"
                  ? "bg-green-500/90 text-white border-green-400/30 shadow-green-500/50"
                  : game.badge === "Premium"
                  ? "bg-purple-500/90 text-white border-purple-400/30 shadow-purple-500/50"
                  : game.badge === "Educational"
                  ? "bg-blue-500/90 text-white border-blue-400/30 shadow-blue-500/50"
                  : game.badge === "Beta"
                  ? "bg-cyan-500/90 text-white border-cyan-400/30 shadow-cyan-500/50"
                  : "bg-orange-500/90 text-white border-orange-400/30 shadow-orange-500/50"
              }`}
              animate={{
                boxShadow: isHovering
                  ? "0 0 20px rgba(255,255,255,0.4), 0 10px 40px rgba(0,0,0,0.3)"
                  : "0 5px 15px rgba(0,0,0,0.2)",
                opacity:
                  game.status === "coming_soon"
                    ? 0.8
                    : 1,
              }}
            >
              {game.badge}
            </motion.span>
          </motion.div>

          {/* 3D Overlay Content */}
          <motion.div
            className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-transparent z-30"
            animate={{
              opacity: isHovering ? 1 : 0,
              borderRadius: isHovering
                ? "16px"
                : "0px",
            }}
            transition={{ duration: 0.5 }}
            style={{
              transform: `translateZ(30px)`,
            }}
          >
            <div className="absolute bottom-0 left-0 right-0 p-6 text-white z-40">
              <motion.h3
                className="text-2xl font-bold mb-3"
                animate={{
                  y: isHovering ? 0 : 30,
                  opacity: isHovering ? 1 : 0,
                }}
                transition={{
                  delay: isHovering ? 0.1 : 0,
                  type: "spring",
                  stiffness: 400,
                  damping: 25,
                }}
                style={{
                  transform: `translateZ(20px)`,
                }}
              >
                {game.title}
              </motion.h3>

              <motion.p
                className="text-white/80 mb-4 text-sm leading-relaxed"
                animate={{
                  y: isHovering ? 0 : 30,
                  opacity: isHovering ? 1 : 0,
                }}
                transition={{
                  delay: isHovering ? 0.15 : 0,
                  type: "spring",
                  stiffness: 400,
                  damping: 25,
                }}
                style={{
                  transform: `translateZ(15px)`,
                }}
              >
                {game.description}
              </motion.p>

              <motion.div
                animate={{
                  y: isHovering ? 0 : 30,
                  opacity: isHovering ? 1 : 0,
                }}
                transition={{
                  delay: isHovering ? 0.2 : 0,
                  type: "spring",
                  stiffness: 400,
                  damping: 25,
                }}
                className="flex gap-2 justify-center flex-wrap"
                style={{
                  transform: `translateZ(25px)`,
                }}
              >
                {/* Play Button - Link redirect */}
                <motion.div
                  whileHover={{
                    scale: 1.05,
                    rotateX: 5,
                  }}
                  whileTap={{ scale: 0.95 }}
                >
                  <Button
                    size="sm"
                    className={`font-semibold flex items-center gap-2 shadow-2xl transition-all duration-300 backdrop-blur-md ${
                      game.status === "available"
                        ? "bg-gradient-to-r from-green-500 to-emerald-500 text-white hover:from-green-600 hover:to-emerald-600 hover:shadow-green-500/50 border border-green-300/20"
                        : "bg-gradient-to-r from-orange-500 to-amber-500 text-white hover:shadow-orange-500/50 border border-orange-300/20 cursor-not-allowed opacity-80"
                    }`}
                    disabled={
                      game.status !== "available"
                    }
                    onClick={(e) => {
                      e.stopPropagation(); // Prevent card click event
                      if (
                        game.status === "available"
                      ) {
                        // Open game in new tab
                        if (
                          gameRoutes[
                            game.id as keyof typeof gameRoutes
                          ]
                        ) {
                          window.open(
                            gameRoutes[
                              game.id as keyof typeof gameRoutes
                            ],
                            '_blank'
                          );
                        } else {
                          // Fallback for games without specific routes
                          console.log(`Playing game ${game.id}`);
                        }
                      }
                    }}
                  >
                    <motion.div
                      whileHover={
                        game.status === "available"
                          ? {
                              rotate: 360,
                              scale: 1.2,
                            }
                          : {}
                      }
                      animate={
                        game.status !== "available"
                          ? {
                              rotate: [0, 5, -5, 0],
                              scale: [1, 1.1, 1],
                            }
                          : {}
                      }
                      transition={
                        game.status === "available"
                          ? { duration: 0.5 }
                          : {
                              duration: 2,
                              repeat: Infinity,
                              ease: "easeInOut",
                            }
                      }
                    >
                      {game.status === "available" ? (
                        <Play className="w-4 h-4" />
                      ) : (
                        <Clock className="w-4 h-4" />
                      )}
                    </motion.div>
                     {game.status === "available"
                       ? "Play"
                       : "Coming Soon"}
                   </Button>
                 </motion.div>
               </motion.div>
            </div>
          </motion.div>
        </motion.div>
      </div>
    );
  };

  return (
    <div className="relative max-w-7xl mx-auto px-4">
      {/* Cards Container */}
      <div className="relative px-16">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStartIndex}
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            transition={{ 
              duration: 0.5, 
              ease: [0.25, 0.46, 0.45, 0.94],
              staggerChildren: 0.1
            }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-6xl mx-auto"
          >
            {visibleGames.map((game, index) => (
              <motion.div
                key={`game-${game.id}-${currentStartIndex}`}
                initial={{ opacity: 0, y: 30, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ 
                  duration: 0.4,
                  delay: index * 0.1,
                  ease: [0.25, 0.46, 0.45, 0.94]
                }}
              >
                <GameCard game={game} index={index} />
              </motion.div>
            ))}
          </motion.div>
        </AnimatePresence>

        {/* Navigation Buttons */}
        <AnimatePresence>
          {currentStartIndex > 0 && (
            <motion.button
              key="prev-button"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              onClick={prevCards}
              className="absolute flex items-center justify-center left-0 top-1/2 -trslatane-y-1/2 -translate-x-8 bg-white/95 dark:bg-gray-800/95 backdrop-blur-md rounded-full p-0 shadow-2xl hover:shadow-3xl transition-all duration-300 border border-gray-200/50 dark:border-gray-700/50 z-40 group hover:scale-110 active:scale-95"
              aria-label="Previous games"
            >
              <ChevronLeft className="w-5 h-5 text-black/80 dark:text-white/80 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors duration-300" />
            </motion.button>
          )}

          {currentStartIndex < maxStartIndex && (
            <motion.button
              key="next-button"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              onClick={nextCards}
              className="absolute flex items-center justify-center right-0 top-1/2 -translate-y-1/2 translate-x-8 bg-white/95 dark:bg-gray-800/95 backdrop-blur-md rounded-full p-0 shadow-2xl hover:shadow-3xl transition-all duration-300 border border-gray-200/50 dark:border-gray-700/50 z-40 group hover:scale-110 active:scale-95"
              aria-label="Next games"
            >
              <ChevronRight className="w-5 h-5 text-black/80 dark:text-white/80 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors duration-300" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Game Counter */}
      <motion.div 
        className="text-center mt-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4, duration: 0.4 }}
      >
        <motion.span 
          className="text-sm text-gray-500 dark:text-gray-400 transition-all duration-300"
          key={currentStartIndex}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
         
        </motion.span>
      </motion.div>
    </div>
  );
}