"use client";

import { motion } from "framer-motion";
import { Star, User, MessageCircle, Heart, Share2, MoreHorizontal } from "lucide-react";
import { useEffect, useState } from "react";

interface Testimonial {
  id: number;
  name: string;
  username: string;
  content: string;
  avatar?: string;
  verified?: boolean;
  likes?: number;
  retweets?: number;
  replies?: number;
  platform?: string;
}

const testimonials: Testimonial[] = [
  {
    id: 1,
    name: "Rayhan Hussain Rahat",
    username: "@rh_rahat_dev",
    content: "Absolutely Awesome, Would really love to use some of these in my projects",
    verified: true,
    platform: "twitter"
  },
  {
    id: 2,
    name: "Paarth Agarwal",
    username: "@PaarthAgarwal17",
    content: "I just tried it out this is crazy awesome",
    platform: "twitter"
  },
  {
    id: 3,
    name: "Micky",
    username: "@rasmickyy",
    content: "Yoo.... This has to be the most beautiful component library I've ever seen!!",
    verified: true,
    platform: "twitter"
  },
  {
    id: 4,
    name: "iOS/MacOS Developer | Swift",
    username: "@InLessimore",
    content: "I really like it I will try to use it my next app",
    platform: "twitter"
  },
  {
    id: 5,
    name: "Rajesh David",
    username: "@rajeshdavidbabu",
    content: "ui.aceternity.com\n\nSo well done. And its bloody free 🤯🤯\n\nPhenomenal work by @mannupaaji",
    verified: true,
    platform: "twitter"
  },
  {
    id: 6,
    name: "Qamar",
    username: "@qamarkanji",
    content: "Man this is awesome",
    platform: "twitter"
  },
  {
    id: 7,
    name: "Rajdeep Seth",
    username: "@rajdeepseth1",
    content: "Stumbled upon ui.aceternity.com today and my mind is blown 🤯\n\nThe seamless integration of framer-motion, tailwind CSS, and shadcn showcases a masterclass in UI design. 🚀 Kudos to @mannupaaji for creating such an innovative and inspirational resource for devs! #UI #nextjs",
    platform: "twitter"
  },
  {
    id: 8,
    name: "Cody De Arkland",
    username: "@Codydearkland",
    content: "This library is so dope. Stoked to see more components drop.",
    verified: true,
    platform: "twitter"
  },
  {
    id: 9,
    name: "Rumit Dhamecha",
    username: "@potatopatato",
    content: "I like the interaction and animation. Beautiful!",
    platform: "twitter"
  },
  {
    id: 10,
    name: "Vinay",
    username: "@vinayisactive",
    content: "Upon my return from a short break every time, I consistently find innovative additions by you ✨ 🚀",
    platform: "twitter"
  },
  {
    id: 11,
    name: "shubh",
    username: "@PatnShubh",
    content: "EseMonday.eth\n\nThis looks pretty cool",
    verified: true,
    platform: "twitter"
  },
  {
    id: 12,
    name: "Ahmad Naufal",
    username: "@ahmadnaufal_id",
    content: "GameforSmart sangat membantu saya dalam membuat quiz interaktif untuk murid-murid saya. Fitur multiplayer-nya sangat seru!",
    platform: "twitter"
  },
  {
    id: 13,
    name: "Siti Rahmawati",
    username: "@siti_rahman",
    content: "Platform pembelajaran yang luar biasa! AI generator untuk soal-soal quiz benar-benar memudahkan pekerjaan sebagai guru.",
    verified: true,
    platform: "twitter"
  },
  {
    id: 14,
    name: "Budi Santoso",
    username: "@budi_educator",
    content: "Real-time leaderboard dan analytics yang detail membuat students jadi lebih termotivasi belajar. Highly recommended!",
    platform: "twitter"
  },
  {
    id: 15,
    name: "Diana Putri",
    username: "@diana_learning",
    content: "Interface yang user-friendly dan fitur customization yang lengkap. Perfect untuk semua level pendidikan!",
    platform: "twitter"
  }
];

export default function TestimonialsScroll() {
  const [columns, setColumns] = useState<{
    left: Testimonial[];
    center: Testimonial[];
    right: Testimonial[];
  }>({ left: [], center: [], right: [] });

  useEffect(() => {
    // Shuffle testimonials and distribute to 3 columns
    const shuffled = [...testimonials].sort(() => Math.random() - 0.5);
    
    const leftColumn = [];
    const centerColumn = [];
    const rightColumn = [];
    
    // Distribute testimonials across columns
    shuffled.forEach((testimonial, index) => {
      const columnIndex = index % 3;
      if (columnIndex === 0) leftColumn.push(testimonial);
      else if (columnIndex === 1) centerColumn.push(testimonial);
      else rightColumn.push(testimonial);
    });
    
    // Triple each column for seamless loop
    setColumns({
      left: [...leftColumn, ...leftColumn, ...leftColumn],
      center: [...centerColumn, ...centerColumn, ...centerColumn],
      right: [...rightColumn, ...rightColumn, ...rightColumn]
    });
  }, []);

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(word => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const formatNumber = (num: number) => {
    if (num >= 1000) {
      return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
  };

  const renderTestimonialCard = (testimonial: Testimonial, index: number) => (
    <motion.div
      key={`${testimonial.id}-${index}`}
      className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-lg hover:shadow-xl transition-shadow duration-300 mb-4 border border-gray-200 dark:border-gray-700"
      whileHover={{ scale: 1.02 }}
      transition={{ duration: 0.2 }}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center space-x-2">
          <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center text-white font-bold text-xs">
            {getInitials(testimonial.name)}
          </div>
          <div>
            <div className="flex items-center space-x-1">
              <h3 className="font-bold text-gray-900 dark:text-white text-xs leading-tight">
                {testimonial.name}
              </h3>
              {testimonial.verified && (
                <div className="w-3 h-3 bg-blue-500 rounded-full flex items-center justify-center">
                  <svg className="w-2 h-2 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                </div>
              )}
            </div>
            <p className="text-gray-500 dark:text-gray-400 text-xs">
              {testimonial.username}
            </p>
          </div>
        </div>
        <button 
          className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors"
          aria-label="More options"
        >
        </button>
      </div>

      {/* Content */}
      <div className="mb-3">
        <p className="text-gray-800 dark:text-gray-200 text-xs leading-relaxed whitespace-pre-wrap">
          {testimonial.content}
        </p>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between text-gray-500 dark:text-gray-400">
        <div className="text-xs text-gray-400">
          {testimonial.platform === 'twitter' ? '𝕏' : testimonial.platform}
        </div>
      </div>
    </motion.div>
  );

  return (
    <div className="relative h-[400px] md:h-[500px] lg:h-[600px] overflow-hidden">
      {/* Gradient overlays */}
      <div className="absolute top-0 left-0 right-0 h-16 md:h-20 bg-gradient-to-b from-gray-50 to-transparent dark:from-gray-900 z-10 pointer-events-none" />
      <div className="absolute bottom-0 left-0 right-0 h-16 md:h-20 bg-gradient-to-t from-gray-50 to-transparent dark:from-gray-900 z-10 pointer-events-none" />
      
      {/* Three Column Layout - Hidden on mobile, visible on desktop */}
      <div className="hidden md:grid md:grid-cols-3 md:gap-4 h-full">
        {/* Left Column - Fastest */}
        <motion.div
          className="flex flex-col"
          animate={{
            y: [0, -1800]
          }}
          transition={{
            duration: 30,
            ease: "linear",
            repeat: Infinity,
          }}
        >
          {columns.left.map((testimonial, index) => renderTestimonialCard(testimonial, index))}
        </motion.div>

        {/* Center Column - Medium Speed */}
        <motion.div
          className="flex flex-col"
          animate={{
            y: [0, -1800]
          }}
          transition={{
            duration: 45,
            ease: "linear",
            repeat: Infinity,
          }}
        >
          {columns.center.map((testimonial, index) => renderTestimonialCard(testimonial, index))}
        </motion.div>

        {/* Right Column - Slowest */}
        <motion.div
          className="flex flex-col"
          animate={{
            y: [0, -1800]
          }}
          transition={{
            duration: 60,
            ease: "linear",
            repeat: Infinity,
          }}
        >
          {columns.right.map((testimonial, index) => renderTestimonialCard(testimonial, index))}
        </motion.div>
      </div>

      {/* Single Column Layout - Mobile Only */}
      <div className="md:hidden">
        <motion.div
          className="flex flex-col space-y-3"
          animate={{
            y: [0, -2000]
          }}
          transition={{
            duration: 40,
            ease: "linear",
            repeat: Infinity,
          }}
        >
          {[...columns.left, ...columns.center, ...columns.right].map((testimonial, index) => renderTestimonialCard(testimonial, index))}
        </motion.div>
      </div>
    </div>
  );
}
