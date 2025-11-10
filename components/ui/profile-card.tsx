"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { MapPin, Star, Trophy, Users } from "lucide-react";

interface ProfileCardProps {
  name: string;
  role: string;
  description: string;
  avatar_url?: string | null;
  country?: string | null;
  className?: string;
  stats?: {
    quizzes: number;
    games: number;
    score: number;
  };
}

// Function to get random Unsplash background image
const getUnsplashImage = (category: string = "abstract", width: number = 400, height: number = 300) => {
  const categories = [
    'abstract', 'nature', 'technology', 'architecture', 'gradient', 
    'geometric', 'minimal', 'colorful', 'pattern', 'texture'
  ];
  
  const randomCategory = categories[Math.floor(Math.random() * categories.length)];
  const selectedCategory = category || randomCategory;
  
  return `https://images.unsplash.com/${width}x${height}/?${selectedCategory}&blur=1&opacity=0.8`;
};

export function ProfileCard({
  name,
  role,
  description,
  avatar_url,
  country,
  className,
  stats,
}: ProfileCardProps) {
  const backgroundImage = getUnsplashImage("gradient", 400, 300);
  const displayName = name || "User";
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className={cn("w-full max-w-sm mx-auto", className)}
    >
      <Card className="overflow-hidden border-none shadow-2xl bg-gradient-to-br from-white to-gray-50 relative group hover:shadow-3xl transition-all duration-500">
        {/* Background Image with Curved Overlay */}
        <div className="relative h-32 sm:h-40 overflow-hidden">
          <img
            src={backgroundImage}
            alt="Profile background"
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
            loading="lazy"
            onError={(e) => {
              // Fallback to a solid gradient if Unsplash fails
              e.currentTarget.style.display = 'none';
              e.currentTarget.parentElement!.style.background = 
                'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
            }}
          />
          
          {/* Gradient Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
          
          {/* Curved Bottom Design */}
          <div className="absolute bottom-0 left-0 right-0">
            <svg 
              viewBox="0 0 400 100" 
              className="w-full h-12 fill-white"
              preserveAspectRatio="none"
            >
              <path d="M0,100 C150,0 250,0 400,100 L400,100 L0,100 Z" />
            </svg>
          </div>
          
          {/* Country Flag - Top Right */}
          {country && country !== "none" && (
            <div className="absolute top-4 right-4">
              <div className="bg-white/90 backdrop-blur-sm rounded-full p-2 shadow-lg">
                <span
                  className={`fi fi-${country.toLowerCase()} w-6 h-4 rounded-sm overflow-hidden shadow-sm`}
                  style={{
                    display: "inline-block",
                    verticalAlign: "middle",
                  }}
                />
              </div>
            </div>
          )}
        </div>

        <CardContent className="relative px-6 pb-6 -mt-6">
          {/* Avatar */}
          <div className="flex justify-center mb-4">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
            >
              <Avatar className="w-16 h-16 sm:w-20 sm:h-20 border-4 border-white shadow-xl ring-4 ring-blue-100">
                <AvatarImage
                  src={
                    avatar_url ||
                    `https://images.unsplash.com/100x100/?portrait&face&random=${encodeURIComponent(displayName)}`
                  }
                  alt={displayName}
                  className="object-cover"
                />
                <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white text-2xl font-bold">
                  {displayName.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
            </motion.div>
          </div>

          {/* Name and Role */}
          <div className="text-center mb-4">
            <motion.h3 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="text-xl sm:text-2xl font-bold text-gray-900 mb-1 tracking-tight"
            >
              {displayName}
            </motion.h3>
            
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
            >
              <Badge 
                variant="secondary" 
                className="bg-gradient-to-r from-blue-500 to-purple-600 text-white font-medium px-3 py-1 text-sm shadow-lg"
              >
                {role}
              </Badge>
            </motion.div>
          </div>

          {/* Stats */}
          {stats && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="flex justify-center space-x-4 sm:space-x-6 mb-4"
            >
              <div className="text-center">
                <div className="flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 bg-blue-100 rounded-full mb-1">
                  <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600" />
                </div>
                <div className="text-base sm:text-lg font-bold text-gray-900">{stats.quizzes}</div>
                <div className="text-xs text-gray-500 font-medium">Kuis</div>
              </div>
              
              <div className="text-center">
                <div className="flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 bg-green-100 rounded-full mb-1">
                  <Users className="w-4 h-4 sm:w-5 sm:h-5 text-green-600" />
                </div>
                <div className="text-base sm:text-lg font-bold text-gray-900">{stats.games}</div>
                <div className="text-xs text-gray-500 font-medium">Game</div>
              </div>
              
              <div className="text-center">
                <div className="flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 bg-yellow-100 rounded-full mb-1">
                  <Star className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-600" />
                </div>
                <div className="text-base sm:text-lg font-bold text-gray-900">{stats.score}</div>
                <div className="text-xs text-gray-500 font-medium">Skor</div>
              </div>
            </motion.div>
          )}

          {/* Description */}
          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
            className="text-center text-gray-600 text-sm leading-relaxed px-2"
          >
            {description}
          </motion.p>

          {/* Decorative Elements */}
          <div className="absolute top-2 left-2 w-2 h-2 bg-blue-400 rounded-full opacity-60" />
          <div className="absolute top-4 left-6 w-1 h-1 bg-purple-400 rounded-full opacity-40" />
          <div className="absolute bottom-2 right-2 w-3 h-3 bg-pink-400 rounded-full opacity-50" />
        </CardContent>
      </Card>
    </motion.div>
  );
}
