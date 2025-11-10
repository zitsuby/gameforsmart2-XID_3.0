"use client";
import {
  Navbar,
  NavBody,
  NavItems,
  MobileNav,
  NavbarLogo,
  NavbarButton,
  MobileNavHeader,
  MobileNavToggle,
  MobileNavMenu,
} from "@/components/ui/resizable-navbar";
import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/contexts/auth-context";
import { useUserProfile } from "@/hooks/use-user-profile";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User } from "lucide-react";

export default function NavbarDemo() {
  const { user, loading } = useAuth();
  const router = useRouter();
  
  // Use shared profile hook with caching
  const { profile: userProfile, isLoading: profileLoading } = useUserProfile();

  // Function to handle profile click
  const handleProfileClick = () => {
    console.log("Profile clicked, navigating to dashboard");
    router.push("/dashboard");
  };

  const navItems = [
    {
      name: "About",
      link: "#about",
    },
    {
      name: "Game",
      link: "#game",
    },
    {
      name: "Quiz",
      link: "#quiz",
    },
  ];

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showScrollToTop, setShowScrollToTop] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollToTop(window.scrollY > 500);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Generate display name
  const displayName = useMemo(() => {
    if (userProfile?.username) return userProfile.username;
    if (user && user.email) return user.email.split("@")[0];
    return "User";
  }, [userProfile, user]);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  return (
    <div className="relative w-full">
      <Navbar>
        {/* Desktop Navigation */}
        <NavBody>
          <NavbarLogo />
          <NavItems items={navItems} />
          <div className="flex items-center gap-4">
            {loading ? (
              <div className="w-8 h-8 rounded-full bg-gray-200 animate-pulse"></div>
            ) : user ? (
              <button
                onClick={handleProfileClick}
                aria-label={`Go to ${displayName} dashboard`}
                className="relative z-10 cursor-pointer outline-none focus:outline-none p-0"
              >
                <div className="flex items-center gap-3 px-4 py-2 rounded-full bg-gradient-to-r from-blue-500 to-purple-600 text-white hover:from-blue-600 hover:to-purple-700 transition-all duration-300 shadow-lg hover:shadow-xl cursor-pointer transform hover:scale-105">
                  {userProfile?.avatar_url ? (
                    <img
                      src={userProfile.avatar_url}
                      alt=""
                      className="w-6 h-6 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
                      <User className="w-4 h-4" aria-hidden="true" />
                    </div>
                  )}
                  <span className="font-medium">{displayName}</span>
                </div>
              </button>
            ) : (
              <NavbarButton
                className="flex items-center gap-3 px-4 py-2 rounded-full bg-gradient-to-r from-blue-500 to-purple-600 text-white hover:from-blue-600 hover:to-purple-700 transition-all duration-300 shadow-lg hover:shadow-xl cursor-pointer transform hover:scale-105"
                href="/auth/login"
              >
                Login
              </NavbarButton>
            )}
          </div>
        </NavBody>

        {/* Mobile Navigation */}
        <MobileNav>
          <MobileNavHeader>
            <NavbarLogo />
            <MobileNavToggle
              isOpen={isMobileMenuOpen}
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            />
          </MobileNavHeader>

          <MobileNavMenu
            isOpen={isMobileMenuOpen}
            onClose={() => setIsMobileMenuOpen(false)}
            className="w-full gap-2"
          >
            {navItems.map((item, idx) => (
              
                <a
                  key={`mobile-link-${idx}`}
                  onClick={(e) => {
                    e.preventDefault();
                    setIsMobileMenuOpen(false);

                    // Handle smooth scrolling with proper offset for mobile
                    const targetId = item.link.replace("#", "");
                    const targetElement = document.getElementById(targetId);
                    if (targetElement) {
                      const navbarHeight = 64; // Height of fixed navbar
                      const targetPosition =
                        targetElement.getBoundingClientRect().top +
                        window.scrollY -
                        navbarHeight;

                      window.scrollTo({
                        top: targetPosition,
                        behavior: "smooth",
                      });
                    }
                  }}
                  className="relative text-neutral-600 dark:text-neutral-300 cursor-pointer w-full text-center py-2 px-4"
                >
                  <span className="block border-b">{item.name}</span>
                </a>
            ))}
            <div className="flex w-full flex-col gap-2">
              {loading ? (
                <div className="w-full h-12 rounded-lg bg-gray-200 animate-pulse"></div>
              ) : user ? (
                <button
                  onClick={() => {
                    console.log(
                      "Mobile profile clicked, navigating to dashboard"
                    );
                    setIsMobileMenuOpen(false);
                    handleProfileClick();
                  }}
                  className="w-full cursor-pointer outline-none focus:outline-none"
                >
                  <div className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-lg bg-gradient-to-r from-blue-500 to-purple-600 text-white font-medium cursor-pointer transform hover:scale-105 transition-all duration-300">
                    {userProfile?.avatar_url ? (
                      <img
                        src={userProfile.avatar_url}
                        alt={displayName}
                        className="w-6 h-6 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                    <span>{displayName}</span>
                  </div>
                </button>
              ) : (
                <NavbarButton
                  onClick={() => setIsMobileMenuOpen(false)}
                  variant="gradient"
                  className="w-full flex items-center justify-center"
                  href="/auth/login"
                >
                  <span className="font-medium">Login</span>
                </NavbarButton>
              )}
            </div>
          </MobileNavMenu>
        </MobileNav>
      </Navbar>

      {/* Scroll to top button */}
      {showScrollToTop && (
        <button
          onClick={scrollToTop}
          className="fixed bottom-6 right-6 z-50 p-3 rounded-full bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-lg hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
          aria-label="Scroll to top"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-5 w-5"
          >
            <path d="m18 15-6-6-6 6" />
          </svg>
        </button>
      )}
    </div>
  );
}
