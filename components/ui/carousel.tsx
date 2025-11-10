"use client";

import { IconArrowNarrowRight } from "@tabler/icons-react";
import { useState, useRef, useId, useEffect } from "react";
import { motion } from "framer-motion";

interface SlideData {
  title: string;
  button: string;
  src: string;
}

interface SlideProps {
  slide: SlideData;
  index: number;
  current: number;
  handleSlideClick: (index: number) => void;
}

const Slide = ({ slide, index, current, handleSlideClick }: SlideProps) => {
  const slideRef = useRef<HTMLLIElement>(null);

  const xRef = useRef(0);
  const yRef = useRef(0);
  const frameRef = useRef<number>();

  useEffect(() => {
    const animate = () => {
      if (!slideRef.current) return;

      const x = xRef.current;
      const y = yRef.current;

      slideRef.current.style.setProperty("--x", `${x}px`);
      slideRef.current.style.setProperty("--y", `${y}px`);

      frameRef.current = requestAnimationFrame(animate);
    };

    frameRef.current = requestAnimationFrame(animate);

    return () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
      }
    };
  }, []);

  const handleMouseMove = (event: React.MouseEvent) => {
    const el = slideRef.current;
    if (!el) return;

    const r = el.getBoundingClientRect();
    xRef.current = event.clientX - (r.left + Math.floor(r.width / 2));
    yRef.current = event.clientY - (r.top + Math.floor(r.height / 2));
  };

  const handleMouseLeave = () => {
    xRef.current = 0;
    yRef.current = 0;
  };

  const imageLoaded = (event: React.SyntheticEvent<HTMLImageElement>) => {
    event.currentTarget.style.opacity = "1";
  };

  const { src, button, title } = slide;

  return (
    <div className="[perspective:1200px] [transform-style:preserve-3d]">
      <motion.li
        ref={slideRef}
        className="flex flex-1 flex-col items-center justify-center relative text-center text-white opacity-100 transition-all duration-500 ease-in-out w-[70vmin] h-[70vmin] mx-[4vmin] z-10 cursor-pointer group"
        onClick={() => handleSlideClick(index)}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ 
          opacity: 1, 
          scale: current !== index ? 0.95 : 1,
          rotateX: current !== index ? 8 : 0,
          y: current !== index ? 20 : 0
        }}
        transition={{ 
          duration: 0.6,
          type: "spring",
          stiffness: 300,
          damping: 30
        }}
        style={{
          transformOrigin: "bottom",
        }}
        whileHover={{
          scale: current === index ? 1.02 : 0.97,
          y: current === index ? -5 : 15
        }}
      >
        {/* Dynamic Shadow */}
        <motion.div
          className="absolute inset-0 rounded-2xl pointer-events-none"
          animate={{
            boxShadow: current === index
              ? "0 25px 50px rgba(0,0,0,0.4), 0 0 30px rgba(59, 130, 246, 0.3)"
              : "0 10px 25px rgba(0,0,0,0.2)"
          }}
          transition={{ duration: 0.3 }}
        />
        
        {/* Glow Ring for Active Slide */}
        {current === index && (
          <motion.div
            className="absolute inset-0 rounded-2xl"
            initial={{ opacity: 0 }}
            animate={{
              opacity: 1,
              boxShadow: "0 0 0 2px rgba(59, 130, 246, 0.5), 0 0 0 4px rgba(59, 130, 246, 0.3), 0 0 0 8px rgba(147, 51, 234, 0.1)"
            }}
            transition={{ duration: 0.5 }}
          />
        )}

        <motion.div
          className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-gray-900 to-black rounded-2xl overflow-hidden transition-all duration-300 ease-out border border-gray-800/50"
          animate={{
            transform: current === index
              ? "translate3d(calc(var(--x) / 30), calc(var(--y) / 30), 0)"
              : "none",
          }}
          transition={{ duration: 0.1 }}
        >
          <img
            className="absolute inset-0 w-[120%] h-[120%] object-cover opacity-100 transition-all duration-700 ease-in-out"
            style={{
              opacity: current === index ? 1 : 0.6,
              filter: current === index ? 'brightness(1.1) contrast(1.1)' : 'brightness(0.8) contrast(0.9)',
            }}
            alt={title}
            src={src}
            onLoad={imageLoaded}
            loading="eager"
            decoding="sync"
          />
          
          {/* Gradient Overlay */}
          <motion.div
            className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent"
            animate={{
              opacity: current === index ? 1 : 0.8,
            }}
            transition={{ duration: 0.6 }}
          />
          
          {/* Active slide blue gradient overlay */}
          {current === index && (
            <motion.div
              className="absolute inset-0 bg-gradient-to-br from-blue-500/20 via-transparent to-purple-500/20"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.3 }}
              transition={{ duration: 1 }}
            />
          )}
        </motion.div>

        <motion.article
          className="relative p-6 md:p-8 transition-all duration-700 ease-in-out z-10"
          animate={{
            opacity: current === index ? 1 : 0,
            y: current === index ? 0 : 20,
            scale: current === index ? 1 : 0.95,
          }}
          transition={{ 
            duration: 0.6,
            delay: current === index ? 0.2 : 0,
            type: "spring",
            stiffness: 300,
            damping: 30
          }}
        >
          <motion.h2 
            className="text-xl md:text-3xl lg:text-4xl font-bold mb-6 bg-gradient-to-r from-white to-gray-200 bg-clip-text text-transparent drop-shadow-lg"
            whileHover={{ scale: 1.05 }}
            transition={{ type: "spring", stiffness: 400 }}
          >
            {title}
          </motion.h2>
          
          <div className="flex justify-center">
            <motion.button 
              className="px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-semibold rounded-2xl shadow-2xl hover:shadow-blue-500/50 transition-all duration-300 backdrop-blur-sm border border-white/20 flex items-center gap-2 group/btn"
              whileHover={{ 
                scale: 1.05, 
                y: -2,
                boxShadow: "0 20px 40px rgba(59, 130, 246, 0.4)"
              }}
              whileTap={{ scale: 0.95 }}
              transition={{ type: "spring", stiffness: 400, damping: 20 }}
            >
              <span>{button}</span>
              <motion.div
                whileHover={{ x: 4 }}
                transition={{ type: "spring", stiffness: 400 }}
              >
                <IconArrowNarrowRight className="w-4 h-4" />
              </motion.div>
              
              {/* Shimmer effect */}
              <motion.div
                className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover/btn:translate-x-full transition-transform duration-1000 rounded-2xl"
                initial={{ x: "-100%" }}
                whileHover={{ x: "100%" }}
              />
            </motion.button>
          </div>
        </motion.article>
      </motion.li>
    </div>
  );
};

interface CarouselControlProps {
  type: string;
  title: string;
  handleClick: () => void;
}

const CarouselControl = ({ type, title, handleClick }: CarouselControlProps) => {
  return (
    <motion.button
      className={`w-12 h-12 flex items-center mx-3 justify-center bg-white/10 backdrop-blur-md border border-white/20 rounded-full focus:border-blue-500 focus:outline-none shadow-lg hover:shadow-xl transition-all duration-300 group ${
        type === "previous" ? "rotate-180" : ""
      }`}
      title={title}
      onClick={handleClick}
      whileHover={{ 
        scale: 1.1, 
        y: -2,
        boxShadow: "0 10px 30px rgba(0,0,0,0.3)"
      }}
      whileTap={{ scale: 0.95 }}
      transition={{ type: "spring", stiffness: 400, damping: 20 }}
    >
      <motion.div
        whileHover={{ x: type === "previous" ? -2 : 2 }}
        transition={{ type: "spring", stiffness: 400 }}
      >
        <IconArrowNarrowRight className="text-white group-hover:text-blue-300 transition-colors duration-300" size={20} />
      </motion.div>
      
      {/* Glow effect */}
      <motion.div
        className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-purple-500/20 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        initial={{ opacity: 0 }}
        whileHover={{ opacity: 1 }}
      />
    </motion.button>
  );
};

interface CarouselProps {
  slides: SlideData[];
}

export default function Carousel({ slides }: CarouselProps) {
  const [current, setCurrent] = useState(0);

  const handlePreviousClick = () => {
    const previous = current - 1;
    setCurrent(previous < 0 ? slides.length - 1 : previous);
  };

  const handleNextClick = () => {
    const next = current + 1;
    setCurrent(next === slides.length ? 0 : next);
  };

  const handleSlideClick = (index: number) => {
    if (current !== index) {
      setCurrent(index);
    }
  };

  const id = useId();

  return (
    <div
      className="relative w-[70vmin] h-[70vmin] mx-auto"
      aria-labelledby={`carousel-heading-${id}`}
    >
      {/* Background blur circles */}
      <motion.div
        className="absolute top-10 left-10 w-32 h-32 bg-blue-500/20 rounded-full blur-3xl"
        animate={{ 
          y: [0, -20, 0],
          scale: [1, 1.1, 1]
        }}
        transition={{ 
          duration: 4,
          repeat: Infinity,
          ease: "easeInOut"
        }}
      />
      <motion.div
        className="absolute bottom-10 right-10 w-40 h-40 bg-purple-500/20 rounded-full blur-3xl"
        animate={{ 
          y: [0, 20, 0],
          scale: [1, 0.9, 1]
        }}
        transition={{ 
          duration: 6,
          repeat: Infinity,
          ease: "easeInOut"
        }}
      />

      <motion.ul
        className="absolute flex mx-[-4vmin]"
        animate={{
          x: `-${current * (100 / slides.length)}%`,
        }}
        transition={{
          duration: 0.8,
          type: "spring",
          stiffness: 300,
          damping: 30
        }}
      >
        {slides.map((slide, index) => (
          <Slide
            key={index}
            slide={slide}
            index={index}
            current={current}
            handleSlideClick={handleSlideClick}
          />
        ))}
      </motion.ul>

      {/* Controls */}
      <motion.div 
        className="absolute flex justify-center w-full top-[calc(100%+2rem)]"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5, duration: 0.6 }}
      >
        <CarouselControl
          type="previous"
          title="Go to previous slide"
          handleClick={handlePreviousClick}
        />

        {/* Slide indicators */}
        <div className="flex items-center mx-6 space-x-2">
          {slides.map((_, index) => (
            <motion.button
              key={index}
              onClick={() => setCurrent(index)}
              className={`relative rounded-full transition-all duration-300 ${
                current === index
                  ? "w-8 h-3 bg-gradient-to-r from-blue-600 to-purple-600"
                  : "w-3 h-3 bg-white/40 hover:bg-white/60"
              }`}
              whileHover={{ scale: 1.2 }}
              whileTap={{ scale: 0.9 }}
            >
              {current === index && (
                <motion.div
                  className="absolute inset-0 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full opacity-50 blur-sm"
                  animate={{ scale: [1, 1.2, 1], opacity: [0.5, 0.3, 0.5] }}
                  transition={{ duration: 2, repeat: Infinity }}
                />
              )}
            </motion.button>
          ))}
        </div>

        <CarouselControl
          type="next"
          title="Go to next slide"
          handleClick={handleNextClick}
        />
      </motion.div>
    </div>
  );
}