"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/auth-context";
import { uploadImage } from "@/lib/upload-image";
import { useI18n } from "@/hooks/use-i18n";
import { formatTimeAgo } from "@/lib/utils";
import {
  User,
  Mail,
  Camera,
  Loader2,
  Save,
  ArrowLeft,
  Shield,
  Key,
  LogOut,
  Trash2,
  Globe,
  Phone,
  School,
  Calendar,
  MapPin,
  Search,
  Edit,
  PencilLine,
  FileText,
  Play,
  Users,
  Award,
  Trophy,
  Star,
  Clock,
  Eye,
  EyeOff,
  HelpCircle,
  Tag,
  BookOpen,
  Heart,
  UserPlus,
  Gift,
  Settings,
  Maximize2,
  X,
  Check,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ImageCrop,
  ImageCropApply,
  ImageCropContent,
  ImageCropReset,
} from "@/components/kibo-ui/image-crop";
import { motion } from "framer-motion";
import { FollowsList } from "@/components/follows/follows-list";
import { ConnectionsStats } from "@/components/follows/connections-stats";
import { useFollowsCount } from "@/hooks/use-follows-count";
import { FriendsProvider } from "@/contexts/friends-context";
import DashboardLayout from "@/components/dashboard-layout";
import { useUserProfile } from "@/hooks/use-user-profile";

// Import flag-icons CSS
import "flag-icons/css/flag-icons.min.css";

// Add import for LocationMap component
import dynamic from "next/dynamic";
import type { LocationMapProps } from "@/components/ui/location-map";
import { Toggle } from "@/components/ui/toggle";

// Dynamically import LocationMap with no SSR to avoid hydration issues
const DynamicLocationMap = dynamic<LocationMapProps>(
  () => import("@/components/ui/location-map").then((mod) => mod.LocationMap),
  { ssr: false }
);

// List of countries for the dropdown
const countries = [
  { value: "none", label: "Select Country", code: "" },
  { value: "ID", label: "Indonesia", code: "id" },
  { value: "MY", label: "Malaysia", code: "my" },
  { value: "SG", label: "Singapore", code: "sg" },
  { value: "US", label: "United States", code: "us" },
  { value: "GB", label: "United Kingdom", code: "gb" },
  { value: "JP", label: "Japan", code: "jp" },
  { value: "KR", label: "South Korea", code: "kr" },
  { value: "CN", label: "China", code: "cn" },
  { value: "AU", label: "Australia", code: "au" },
  { value: "DE", label: "Germany", code: "de" },
  { value: "FR", label: "France", code: "fr" },
  { value: "IT", label: "Italy", code: "it" },
  { value: "ES", label: "Spain", code: "es" },
  { value: "NL", label: "Netherlands", code: "nl" },
  { value: "BR", label: "Brazil", code: "br" },
  { value: "CA", label: "Canada", code: "ca" },
  { value: "MX", label: "Mexico", code: "mx" },
  { value: "AR", label: "Argentina", code: "ar" },
  { value: "IN", label: "India", code: "in" },
  { value: "RU", label: "Russia", code: "ru" },
  { value: "ZA", label: "South Africa", code: "za" },
  { value: "NG", label: "Nigeria", code: "ng" },
  { value: "EG", label: "Egypt", code: "eg" },
  { value: "SA", label: "Saudi Arabia", code: "sa" },
  { value: "AE", label: "United Arab Emirates", code: "ae" },
  { value: "TH", label: "Thailand", code: "th" },
  { value: "VN", label: "Vietnam", code: "vn" },
  { value: "PH", label: "Philippines", code: "ph" },
  { value: "NZ", label: "New Zealand", code: "nz" },
];

// Calculate age from birthdate
const calculateAge = (birthdate: string | null): number | null => {
  if (!birthdate) return null;

  const today = new Date();
  const birthDate = new Date(birthdate);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();

  if (
    monthDiff < 0 ||
    (monthDiff === 0 && today.getDate() < birthDate.getDate())
  ) {
    age--;
  }

  return age;
};

// Helper functions for quiz display
const getCategoryDisplay = (category: string) => {
  const categoryMap: { [key: string]: string } = {
    general: "Umum",
    education: "Pendidikan",
    science: "Sains",
    technology: "Teknologi",
    history: "Sejarah",
    geography: "Geografi",
    language: "Bahasa",
    mathematics: "Matematika",
    sports: "Olahraga",
    entertainment: "Hiburan",
    business: "Bisnis",
    health: "Kesehatan",
  };
  return categoryMap[category] || category;
};

const getLanguageDisplay = (language: string) => {
  const languageMap: { [key: string]: { name: string; flag: string } } = {
    id: { name: "Bahasa Indonesia", flag: "fi-id" },
    en: { name: "English", flag: "fi-us" },
  };
  return languageMap[language] || { name: language, flag: "fi-id" };
};

// Categories data for dashboard-style rendering
const dashboardCategories = [
  {
    value: "all",
    label: "All Categories",
    icon: <BookOpen className="h-4 w-4 text-blue-500" />,
    bgImage:
      "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=800&h=600&fit=crop&crop=entropy&auto=format&q=80",
  },
  {
    value: "general",
    label: "General",
    icon: <BookOpen className="h-4 w-4 text-gray-500" />,
    bgImage:
      "https://images.unsplash.com/photo-1707926310424-f7b837508c40?q=80&w=1632&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    value: "science",
    label: "Science",
    icon: <BookOpen className="h-4 w-4 text-green-500" />,
    bgImage:
      "https://images.unsplash.com/photo-1532094349884-543bc11b234d?q=80&w=2070&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    value: "math",
    label: "Mathematics",
    icon: <BookOpen className="h-4 w-4 text-red-500" />,
    bgImage:
      "https://images.unsplash.com/photo-1636466497217-26a8cbeaf0aa?q=80&w=1074&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    value: "history",
    label: "History",
    icon: <Clock className="h-4 w-4 text-yellow-500" />,
    bgImage:
      "https://images.unsplash.com/photo-1461360370896-922624d12aa1?w=800&h=600&fit=crop&crop=entropy&auto=format&q=80",
  },
  {
    value: "geography",
    label: "Geography",
    icon: <Globe className="h-4 w-4 text-teal-500" />,
    bgImage:
      "https://images.unsplash.com/photo-1592252032050-34897f779223?q=80&w=764&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    value: "language",
    label: "Language",
    icon: <BookOpen className="h-4 w-4 text-purple-500" />,
    bgImage:
      "https://images.unsplash.com/photo-1620969427101-7a2bb6d83273?q=80&w=1171&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    value: "technology",
    label: "Technology",
    icon: <BookOpen className="h-4 w-4 text-blue-500" />,
    bgImage:
      "https://plus.unsplash.com/premium_photo-1661963874418-df1110ee39c1?q=80&w=1086&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    value: "sports",
    label: "Sports",
    icon: <BookOpen className="h-4 w-4 text-orange-500" />,
    bgImage:
      "https://images.unsplash.com/photo-1556817411-31ae72fa3ea0?q=80&w=1170&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    value: "entertainment",
    label: "Entertainment",
    icon: <BookOpen className="h-4 w-4 text-pink-500" />,
    bgImage:
      "https://images.unsplash.com/photo-1470020618177-f49a96241ae7?q=80&w=688&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
  },
  {
    value: "business",
    label: "Business",
    icon: <BookOpen className="h-4 w-4 text-indigo-500" />,
    bgImage:
      "https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=800&h=600&fit=crop&crop=entropy&auto=format&q=80",
  },
];

// Function untuk render quiz image dengan fallback ke category image dan gradient (sama seperti dashboard)
const renderDashboardQuizImage = (quiz: any) => {
  const categoryObj = dashboardCategories.find(
    (c) => c.value === quiz.category
  );

  // Generate gradient background berdasarkan kategori jika gambar tidak tersedia
  const getCategoryGradient = (category: string) => {
    const gradients = {
      science: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
      mathematics: "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)",
      history: "linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)",
      geography: "linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)",
      language: "linear-gradient(135deg, #d299c2 0%, #fef9d7 100%)",
      technology: "linear-gradient(135deg, #89f7fe 0%, #66a6ff 100%)",
      sports: "linear-gradient(135deg, #fdbb2d 0%, #22c1c3 100%)",
      entertainment: "linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)",
      business: "linear-gradient(135deg, #a8caba 0%, #5d4e75 100%)",
      general: "linear-gradient(135deg, #74b9ff 0%, #0984e3 100%)",
    };
    return gradients[category as keyof typeof gradients] || gradients.general;
  };

  const fallbackImage = categoryObj?.bgImage;
  const categoryGradient = getCategoryGradient(quiz.category);

  // Priority: quiz.image_url -> category image -> gradient only
  let imageUrl = null;
  if (quiz.image_url) {
    imageUrl = quiz.image_url;
  } else if (fallbackImage) {
    imageUrl = fallbackImage;
  }
  // Jika tidak ada image URL, hanya gunakan gradient

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Background gradient sebagai base */}
      <div
        className="absolute inset-0"
        style={{ background: categoryGradient }}
      />

      {/* Image overlay jika tersedia */}
      {imageUrl && (
        <img
          src={imageUrl}
          alt={quiz.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 opacity-80"
          loading="lazy"
          onError={(e) => {
            const target = e.currentTarget;
            if (quiz.image_url && target.src === quiz.image_url) {
              // Fallback ke category image
              if (fallbackImage) target.src = fallbackImage;
              else target.style.display = "none";
            } else {
              // Hide image, show gradient only
              target.style.display = "none";
            }
          }}
        />
      )}

      {/* Pattern overlay untuk texture */}
      <div className="absolute inset-0 opacity-10">
        <svg
          width="60"
          height="60"
          viewBox="0 0 60 60"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full"
        >
          <g fill="none" fillRule="evenodd">
            <g fill="white" fillOpacity="0.1">
              <circle cx="30" cy="30" r="2" />
              <circle cx="10" cy="10" r="1" />
              <circle cx="50" cy="10" r="1" />
              <circle cx="10" cy="50" r="1" />
              <circle cx="50" cy="50" r="1" />
            </g>
          </g>
        </svg>
      </div>

      {/* Gradient overlay untuk readability */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent"></div>
    </div>
  );
};

// Add debounce function for search
const useDebounce = (value: string, delay: number) => {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
};

export default function ProfilePage() {
  const { user, loading: authLoading, signOut } = useAuth();
  const router = useRouter();
  const {
    t,
    currentLanguage,
    changeLanguage,
    supportedLanguages,
    isLoading: i18nLoading,
  } = useI18n();
  
  // Use shared profile hook with caching
  const { profile: cachedProfile, isLoading: profileLoading, updateProfile: updateProfileMutation, refetch: refetchProfile } = useUserProfile();
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [usernameValidation, setUsernameValidation] = useState({
    isValid: true,
    isChecking: false,
    message: "",
  });

  // Image crop states
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [croppedImage, setCroppedImage] = useState<string | null>(null);
  const [croppedFile, setCroppedFile] = useState<File | null>(null);
  const [avatarCropModalOpen, setAvatarCropModalOpen] = useState(false);

  // Modal states
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [changePasswordModalOpen, setChangePasswordModalOpen] = useState(false);
  const [deleteAccountModalOpen, setDeleteAccountModalOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [fullscreenMapOpen, setFullscreenMapOpen] = useState(false);
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [userQuizzes, setUserQuizzes] = useState<any[]>([]);
  const [filteredQuizzes, setFilteredQuizzes] = useState<any[]>([]);
  const [favoriteQuizzes, setFavoriteQuizzes] = useState<any[]>([]);
  const [filteredFavoriteQuizzes, setFilteredFavoriteQuizzes] = useState<any[]>(
    []
  );
  const [searchQuery, setSearchQuery] = useState("");
  // Quiz pagination state
  const [quizCurrentPage, setQuizCurrentPage] = useState(1);
  const [quizTotalPages, setQuizTotalPages] = useState(1);
  const quizPerPage = 6;
  // Favorite quiz pagination state
  const [favoriteCurrentPage, setFavoriteCurrentPage] = useState(1);
  const [favoriteTotalPages, setFavoriteTotalPages] = useState(1);
  const [userStats, setUserStats] = useState({
    totalQuizzes: 0,
    totalPlays: 0,
    followers: 0,
    badges: [] as string[],
  });

  // Add address search state
  const [addressSearch, setAddressSearch] = useState("");
  const [addressResults, setAddressResults] = useState<
    Array<{
      formatted: string;
      lat: number;
      lng: number;
    }>
  >([]);
  const [searchingAddress, setSearchingAddress] = useState(false);
  const [showAddressResults, setShowAddressResults] = useState(false);

  // Add map preview state
  const [showMapPreview, setShowMapPreview] = useState(false);

  // Add debounced search term
  const debouncedAddressSearch = useDebounce(addressSearch, 500);

  // Get real friends count with refetch capability
  const { followsCount, refetch: refetchFollowsCount } = useFollowsCount();

  // State for following and followers counts
  const [followingCount, setFollowingCount] = useState(0);
  const [followersCount, setFollowersCount] = useState(0);

  // Map cached profile to local state format for compatibility
  const profile = cachedProfile as any;
  const userProfile = profile ? {
    username: profile.username || '',
    fullname: profile.fullname || '',
    email: profile.email || '',
    avatar_url: profile.avatar_url || null,
    created_at: profile.created_at || '',
    country: profile.country || null,
    organization: profile.organization || null,
    phone: profile.phone || null,
    birthdate: profile.birthdate || null,
    address: profile.address || null,
    latitude: profile.latitude || null,
    longitude: profile.longitude || null,
    language: profile.language || null,
    favorite_quiz: profile.favorite_quiz || null,
    is_profile_public: profile.is_profile_public ?? true,
  } : null;

  const displayName =
    userProfile?.username || user?.email?.split("@")[0] || "User";

  const [formData, setFormData] = useState({
    username: "",
    fullname: "",
    country: "none",
    organization: "",
    phone: "",
    birthdate: "",
    address: "",
    language: "en",
    isProfilePublic: true,
    latitude: null as number | null,
    longitude: null as number | null,
  });

  // Fetch following and followers counts
  const fetchFollowCounts = async () => {
    if (!user?.id) return;

    try {
      const [followingRes, followersRes] = await Promise.all([
        fetch(`/api/follows?userId=${user.id}&type=following&page=1&limit=1`),
        fetch(`/api/follows?userId=${user.id}&type=followers&page=1&limit=1`),
      ]);

      const [followingData, followersData] = await Promise.all([
        followingRes.json(),
        followersRes.json(),
      ]);

      setFollowingCount(followingData.pagination?.total || 0);
      setFollowersCount(followersData.pagination?.total || 0);
    } catch (error) {
      console.error("Error fetching follow counts:", error);
    }
  };

  useEffect(() => {
    if (!authLoading && !user && !isLoggingOut) {
      router.push("/auth/login");
      return;
    }

    if (user && !isLoggingOut) {
      // Profile handled by useUserProfile hook - no manual fetch needed
      fetchUserQuizzes();
      fetchUserStats();
      fetchFavoriteQuizzes();
      fetchFollowCounts(); // Fetch following and followers counts

      // User authenticated successfully
    }
  }, [user, authLoading, router, isLoggingOut]);

  // Set loading to false when profile is loaded from useUserProfile hook
  useEffect(() => {
    if (!profileLoading && cachedProfile !== undefined) {
      setLoading(false);
    }
  }, [profileLoading, cachedProfile]);

  // Initialize form data when modal opens OR when userProfile changes
  useEffect(() => {
    if (userProfile) {
      setFormData({
        username: userProfile.username || "",
        fullname: userProfile.fullname || "",
        country: userProfile.country || "none",
        organization: userProfile.organization || "",
        phone: userProfile.phone || "",
        birthdate: userProfile.birthdate || "",
        address: userProfile.address || "",
        language: userProfile.language || "en",
        isProfilePublic: userProfile.is_profile_public ?? true,
        latitude: userProfile.latitude || null,
        longitude: userProfile.longitude || null,
      });
      setAddressSearch(userProfile.address || "");
      // Reset address dropdown state when data is loaded
      setShowAddressResults(false);
      setAddressResults([]);
    }
  }, [
    userProfile?.username,
    userProfile?.fullname,
    userProfile?.country,
    userProfile?.organization,
    userProfile?.phone,
    userProfile?.birthdate,
    userProfile?.address,
    userProfile?.language,
    userProfile?.is_profile_public,
    userProfile?.latitude,
    userProfile?.longitude,
  ]);

  // Reset address dropdown when modal opens
  useEffect(() => {
    if (editModalOpen) {
      setShowAddressResults(false);
      setAddressResults([]);
    }
  }, [editModalOpen]);

  // Refetch favorite quizzes when userProfile changes
  useEffect(() => {
    if (userProfile) {
      fetchFavoriteQuizzes();
    }
  }, [userProfile?.favorite_quiz]);

  // Effect to control Leaflet z-index
  useEffect(() => {
    // Add custom CSS to control Leaflet z-index
    const leafletOverrideStyles = `
      .leaflet-pane,
      .leaflet-tile,
      .leaflet-marker-icon,
      .leaflet-marker-shadow,
      .leaflet-tile-pane,
      .leaflet-tile-container,
      .leaflet-overlay-pane,
      .leaflet-shadow-pane,
      .leaflet-marker-pane,
      .leaflet-tooltip-pane,
      .leaflet-popup-pane,
      .leaflet-map-pane canvas,
      .leaflet-map-pane svg,
      .leaflet-control-container {
        z-index: 1 !important;
      }
      .leaflet-popup {
        z-index: 2 !important;
      }
    `;

    // Check if style already exists to avoid duplicates
    const existingStyle = document.getElementById("leaflet-override-styles");
    if (!existingStyle) {
      const styleElement = document.createElement("style");
      styleElement.id = "leaflet-override-styles";
      styleElement.textContent = leafletOverrideStyles;
      document.head.appendChild(styleElement);
    }

    // Cleanup function
    return () => {
      const styleElement = document.getElementById("leaflet-override-styles");
      if (styleElement) {
        styleElement.remove();
      }
    };
  }, []);

  // Update searchAddress function to be useCallback
  const searchAddress = useCallback(async () => {
    if (!addressSearch.trim() || addressSearch.trim().length < 3) return;

    setSearchingAddress(true);
    setAddressResults([]);

    try {
      const response = await fetch(
        `/api/geocode?q=${encodeURIComponent(addressSearch)}`
      );
      const data = await response.json();

      if (data.results && data.results.length > 0) {
        setAddressResults(
          data.results.map((result: any) => ({  
            formatted: result.formatted,
            lat: result.geometry.lat,
            lng: result.geometry.lng,
          }))
        );
        setShowAddressResults(true);
      } else {
        // Don't show error toast for automatic searches
        if (addressSearch.trim().length > 3) {
          setShowAddressResults(false);
        }
      }
    } catch (error) {
      console.error("Error searching address:", error);
      // Don't show error toast for automatic searches
    } finally {
      setSearchingAddress(false);
    }
  }, [addressSearch]);

  // Add effect to automatically search when debounced value changes
  useEffect(() => {
    if (debouncedAddressSearch.trim().length >= 3) {
      searchAddress();
    } else {
      setShowAddressResults(false);
    }
  }, [debouncedAddressSearch, searchAddress]);

  // Removed: fetchUserProfile - now handled by useUserProfile hook with caching
  const fetchUserProfile_OLD = async () => {
    // This function is no longer used - profile data comes from useUserProfile hook
    // Keeping as reference in case of rollback needed
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select(
          "username, fullname, email, avatar_url, created_at, country, organization, phone, birthdate, address, latitude, longitude, language, favorite_quiz, is_profile_public"
        )
        .eq("auth_user_id", user.id)
        .single();

      if (error) {
        console.error("Error fetching profile:", error);

        // If profile not found (PGRST116), create new profile
        if (error.code === "PGRST116") {
          // Profile not found, creating new profile
          await createUserProfile();
          return;
        }

        toast.error("Failed to load profile");
        return;
      }

      // setUserProfile(data); // Commented - now using cached profile
    } catch (error) {
      console.error("Error in fetchUserProfile:", error);
      toast.error("An error occurred while loading profile");
    } finally {
      setLoading(false);
    }
  };

  const createUserProfile = async () => {
    if (!user) return;

    try {
      // Extract username from email or create default
      let username = "";
      let email = "";

      if (user.email) {
        email = user.email;
        username = user.email.split("@")[0];

        // Check if username already exists, if yes add random number
        const { data: existingUsername } = await supabase
          .from("profiles")
          .select("id")
          .eq("username", username)
          .single();

        if (existingUsername) {
          username = `${username}${Math.floor(Math.random() * 1000)}`;
        }
      } else {
        username = `user_${Math.floor(Math.random() * 10000)}`;
        email = `${username}@example.com`;
      }

      // Create new profile
      // NOTE: Don't pass 'id' - the trigger will auto-generate XID
      // Pass 'auth_user_id' to link with auth.users table
      const profileData = {
        auth_user_id: user.id,
        username: username,
        email: email,
        fullname:
          user.user_metadata?.full_name || user.user_metadata?.name || username,
        avatar_url: user.user_metadata?.avatar_url || null,
        created_at: new Date().toISOString(),
      };

      const { data: newProfile, error: insertError } = await supabase
        .from("profiles")
        .insert(profileData)
        .select(
          "username, fullname, email, avatar_url, created_at, country, organization, phone, birthdate, address, latitude, longitude, language, favorite_quiz, is_profile_public"
        )
        .single();

      if (insertError) {
        console.error("Error creating profile:", insertError);
        toast.error("Failed to create profile: " + insertError.message);
        return;
      }

      // Profile created successfully - refetch to update cache
      await refetchProfile();

      toast.success("Profile created successfully!");
    } catch (error) {
      console.error("Error creating user profile:", error);
      toast.error("Failed to create profile");
    }
  };

  const fetchUserQuizzes = async () => {
    if (!user) return;

    try {
      // Fetching user's quizzes

      // Get user's profile XID first
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("auth_user_id", user.id)
        .single();

      if (profileError || !profileData?.id) {
        console.error(
          "Could not find profile for user:",
          user.id,
          profileError
        );
        setUserQuizzes([]);
        return;
      }

      // Use the correct column name: creator_id and fetch question count
      const { data, error } = await supabase
        .from("quizzes")
        .select(
          `
          id, 
          title, 
          description, 
          image_url, 
          created_at, 
          category, 
          language, 
          is_public,
          questions
        `
        )
        .eq("creator_id", profileData.id)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching user quizzes:", error);
        setUserQuizzes([]);
        return;
      }

      // Process data to include question count from JSONB
      const processedData =
        data?.map((quiz) => ({
          ...quiz,
          questionCount: Array.isArray(quiz.questions)
            ? quiz.questions.length
            : 0,
        })) || [];

      // Successfully fetched user quizzes
      setUserQuizzes(processedData);
      setFilteredQuizzes(processedData);
      updateQuizPagination(processedData, searchQuery);
    } catch (error) {
      console.error("Error in fetchUserQuizzes:", error);
      setUserQuizzes([]);
      setFilteredQuizzes([]);
    }
  };

  const fetchUserStats = async () => {
    if (!user) return;

    try {
      // Get user's profile XID first
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("auth_user_id", user.id)
        .single();

      if (profileError || !profileData?.id) {
        console.error(
          "Could not find profile for user:",
          user.id,
          profileError
        );
        return;
      }

      // Fetch total quizzes created using correct column: creator_id
      const { count: quizzesCount, error: quizzesError } = await supabase
        .from("quizzes")
        .select("*", { count: "exact", head: true })
        .eq("creator_id", profileData.id);

      if (quizzesError) {
        console.error("Error fetching quiz count:", quizzesError);
      }

      // Fetch games where user participated using JSONB participants
      const { data: sessionsData, error: participantError } = await supabase
        .from("game_sessions")
        .select("id, participants, started_at, ended_at")
        .not("started_at", "is", null)
        .not("ended_at", "is", null);

      if (participantError) {
        console.error("Error fetching game sessions:", participantError);
      }

      // Count games where user participated
      let participantGamesCount = 0;
      if (sessionsData) {
        participantGamesCount = sessionsData.filter((session: any) => {
          const participants = session.participants || [];
          return participants.some((p: any) => p.user_id === user.id);
        }).length;
      }

      // Fetch total games hosted - only count completed games
      const { count: hostedGamesCount, error: hostError } = await supabase
        .from("game_sessions")
        .select("*", { count: "exact", head: true })
        .eq("host_id", profileData.id)
        .not("started_at", "is", null)
        .not("ended_at", "is", null);

      if (hostError) {
        console.error("Error fetching hosted games:", hostError);
      }

      // Total games = participant games + hosted games (only completed games counted)
      const totalGames = (participantGamesCount || 0) + (hostedGamesCount || 0);

      // Stats fetched successfully

      setUserStats({
        totalQuizzes: quizzesCount || 0,
        totalPlays: totalGames,
        followers: 0, // Will be updated from hook
        badges: ["Early Adopter", "Quiz Master", "Top Player"] as string[], // Mock data
      });
    } catch (error) {
      console.error("Error fetching user stats:", error);
      // Set default values on error
      setUserStats({
        totalQuizzes: 0,
        totalPlays: 0,
        followers: 0,
        badges: ["Early Adopter", "Quiz Master", "Top Player"] as string[],
      });
    }
  };

  const fetchFavoriteQuizzes = async () => {
    if (!user || !userProfile?.favorite_quiz?.favorites?.length) {
      setFavoriteQuizzes([]);
      setFilteredFavoriteQuizzes([]);
      updateFavoritePagination([], searchQuery);
      return;
    }

    try {
      const favoriteIds = userProfile.favorite_quiz.favorites;

      const { data, error } = await supabase
        .from("quizzes")
        .select(
          `
           id, 
           title, 
           description, 
           image_url, 
           created_at, 
           category, 
           language, 
           is_public,
           creator_id,
           questions,
           profiles:profiles!quizzes_creator_id_fkey (
             username,
             avatar_url
           )
         `
        )
        .in("id", favoriteIds)
        .eq("is_public", true) // Only show public quizzes
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching favorite quizzes:", error);
        setFavoriteQuizzes([]);
        setFilteredFavoriteQuizzes([]);
        return;
      }

      // Process data to include question count from JSONB array
      const processedData =
        data?.map((quiz) => ({
          ...quiz,
          questionCount: Array.isArray(quiz.questions)
            ? quiz.questions.length
            : 0,
        })) || [];

      // Successfully fetched favorite quizzes
      setFavoriteQuizzes(processedData);
      setFilteredFavoriteQuizzes(processedData);
      updateFavoritePagination(processedData, searchQuery);
    } catch (error) {
      console.error("Error in fetchFavoriteQuizzes:", error);
      setFavoriteQuizzes([]);
      setFilteredFavoriteQuizzes([]);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSelectChange = (name: string, value: string) => {
    setFormData({
      ...formData,
      [name]: value,
    });
  };

  // Search and pagination functions for quiz list
  const updateQuizPagination = (quizzes: any[], query: string = "") => {
    const filtered = query
      ? quizzes.filter(
          (quiz) =>
            quiz.title.toLowerCase().includes(query.toLowerCase()) ||
            quiz.description?.toLowerCase().includes(query.toLowerCase()) ||
            getCategoryDisplay(quiz.category)
              .toLowerCase()
              .includes(query.toLowerCase())
        )
      : quizzes;

    setFilteredQuizzes(filtered);
    const pages = Math.ceil(filtered.length / quizPerPage);
    setQuizTotalPages(pages);
    setQuizCurrentPage(1); // Reset to first page when filtering
  };

  const updateFavoritePagination = (quizzes: any[], query: string = "") => {
    const filtered = query
      ? quizzes.filter(
          (quiz) =>
            quiz.title.toLowerCase().includes(query.toLowerCase()) ||
            quiz.description?.toLowerCase().includes(query.toLowerCase()) ||
            getCategoryDisplay(quiz.category)
              .toLowerCase()
              .includes(query.toLowerCase())
        )
      : quizzes;

    setFilteredFavoriteQuizzes(filtered);
    const pages = Math.ceil(filtered.length / quizPerPage);
    setFavoriteTotalPages(pages);
    setFavoriteCurrentPage(1); // Reset to first page when filtering
  };

  const executeSearch = () => {
    updateQuizPagination(userQuizzes, searchQuery);
    updateFavoritePagination(favoriteQuizzes, searchQuery);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      executeSearch();
    }
  };

  const getCurrentPageQuizzes = () => {
    const startIndex = (quizCurrentPage - 1) * quizPerPage;
    const endIndex = startIndex + quizPerPage;
    return filteredQuizzes.slice(startIndex, endIndex);
  };

  const getCurrentPageFavoriteQuizzes = () => {
    const startIndex = (favoriteCurrentPage - 1) * quizPerPage;
    const endIndex = startIndex + quizPerPage;
    return filteredFavoriteQuizzes.slice(startIndex, endIndex);
  };

  const goToQuizPage = (page: number) => {
    setQuizCurrentPage(page);
  };

  const goToFavoritePage = (page: number) => {
    setFavoriteCurrentPage(page);
  };

  // Add selectAddress function
  const selectAddress = (address: string, lat: number, lng: number) => {
    setFormData({
      ...formData,
      address,
      latitude: lat,
      longitude: lng,
    });
    setAddressSearch(address);
    setShowAddressResults(false);
    setShowMapPreview(true);
  };

  // Real-time username validation function
  const validateUsernameRealtime = useCallback(
    async (username: string) => {
      if (!user || username === userProfile?.username) {
        setUsernameValidation({
          isValid: true,
          isChecking: false,
          message: "",
        });
        return;
      }

      // Basic format validation
      if (username.length > 0 && username.length < 3) {
        setUsernameValidation({
          isValid: false,
          isChecking: false,
          message: "Username must be at least 3 characters long",
        });
        return;
      }

      const usernameRegex = /^[a-zA-Z0-9_]+$/;
      if (username.length > 0 && !usernameRegex.test(username)) {
        setUsernameValidation({
          isValid: false,
          isChecking: false,
          message:
            "Username can only contain letters, numbers, and underscores",
        });
        return;
      }

      if (username.length >= 3) {
        setUsernameValidation({
          isValid: true,
          isChecking: true,
          message: "Checking availability...",
        });

        try {
          const { data: existingUsers, error } = await supabase
            .from("profiles")
            .select("id, username")
            .ilike("username", username)
            .neq("id", user.id);

          if (error) {
            setUsernameValidation({
              isValid: false,
              isChecking: false,
              message: "Failed to check username availability",
            });
            return;
          }

          const usernameExists = existingUsers?.some(
            (profile) =>
              profile.username.toLowerCase() === username.toLowerCase()
          );

          if (usernameExists) {
            setUsernameValidation({
              isValid: false,
              isChecking: false,
              message: "Username is already taken",
            });
          } else {
            setUsernameValidation({
              isValid: true,
              isChecking: false,
              message: "Username is available",
            });
          }
        } catch (err) {
          setUsernameValidation({
            isValid: false,
            isChecking: false,
            message: "Failed to check username availability",
          });
        }
      } else {
        setUsernameValidation({
          isValid: true,
          isChecking: false,
          message: "",
        });
      }
    },
    [user, userProfile?.username]
  );

  // Debounced username for validation
  const debouncedUsername = useDebounce(formData.username, 500);

  // Effect to trigger username validation when debounced username changes
  useEffect(() => {
    if (debouncedUsername) {
      validateUsernameRealtime(debouncedUsername);
    }
  }, [debouncedUsername, validateUsernameRealtime]);

  const handleSaveProfile = async () => {
    if (!user) return;

    // Validate that userProfile is loaded before saving
    if (!userProfile) {
      toast.error("Please wait, profile data is still loading...");
      return;
    }

    // Validate required fields
    if (!formData.username || !formData.fullname) {
      toast.error("Username and fullname are required");
      return;
    }

    setSaving(true);
    try {
      // Check if username is already taken (but not by current user)
      if (formData.username !== userProfile?.username) {
        // First check: case-insensitive username check
        const { data: existingUsers, error: checkError } = await supabase
          .from("profiles")
          .select("id, username")
          .ilike("username", formData.username)
          .neq("id", user.id);

        if (checkError) {
          console.error("Username check error:", checkError);
          toast.error("Failed to validate username");
          setSaving(false);
          return;
        }

        // Check if any existing username matches (case-insensitive)
        const usernameExists = existingUsers?.some(
          (profile) =>
            profile.username.toLowerCase() === formData.username.toLowerCase()
        );

        if (usernameExists) {
          toast.error("Username is already taken"); // Keep this hardcoded as it's a validation message
          setSaving(false);
          return;
        }

        // Additional validation: Check minimum length and format
        if (formData.username.length < 3) {
          toast.error("Username must be at least 3 characters long");
          setSaving(false);
          return;
        }

        // Check for valid username format (alphanumeric and underscore only)
        const usernameRegex = /^[a-zA-Z0-9_]+$/;
        if (!usernameRegex.test(formData.username)) {
          toast.error(
            "Username can only contain letters, numbers, and underscores"
          );
          setSaving(false);
          return;
        }
      }

      // Prepare update data
      const updateData = {
        username: formData.username,
        fullname: formData.fullname,
        country: formData.country === "none" ? null : formData.country,
        organization: formData.organization || null,
        phone: formData.phone || null,
        birthdate: formData.birthdate || null,
        address: formData.address || null,
        latitude: formData.latitude || null,
        longitude: formData.longitude || null,
        language: formData.language,
        is_profile_public: formData.isProfilePublic,
      };

      // Update profile using Supabase
      console.log("📤 Updating profile with data:", updateData);
      
      const { data: updatedProfile, error } = await supabase
        .from("profiles")
        .update(updateData)
        .eq("auth_user_id", user.id)
        .select()
        .single();

      if (error) {
        console.error("❌ Update error:", error);
        console.error("Error details:", {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code,
        });
        toast.error(error.message || "Gagal menyimpan profile");
        return;
      }

      console.log("✅ Profile updated successfully:", updatedProfile);

      // Update language in i18n if it was changed
      if (formData.language !== userProfile?.language) {
        changeLanguage(formData.language as any);
      }

      toast.success("Profile berhasil disimpan!");

      // Refresh profile data from database
      await refetchProfile();
    } catch (error: any) {
      console.error("❌ Unexpected error updating profile:", error);
      toast.error(error.message || "Gagal menyimpan profile");
    } finally {
      setSaving(false);
    }
  };

  // Handle file selection - opens crop modal
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Check if it's a GIF or animated WebP - skip crop and upload directly
      if (file.type === "image/gif" || file.type === "image/webp") {
        handleDirectImageUpload(file);
      } else {
        setSelectedFile(file);
        setCroppedImage(null);
        setCroppedFile(null);
        setAvatarCropModalOpen(true);
      }
      // Reset input value so same file can be selected again
      e.target.value = "";
    }
  };

  // Handle direct upload for GIF and animated WebP (skip crop)
  const handleDirectImageUpload = async (file: File) => {
    if (!user) return;

    setUploadingImage(true);

    // Show info toast for animated formats
    const isGif = file.type === "image/gif";
    const isWebP = file.type === "image/webp";
    
    if (isGif || isWebP) {
      toast.info(
        `${isGif ? "GIF" : "WebP"} terdeteksi! Animasi akan dipertahankan. Upload langsung tanpa crop...`,
        { duration: 3000 }
      );
    }

    try {
      // Upload image to storage directly without processing
      const imageUrl = await uploadImage(file, `avatars/${user.id}`);

      if (!imageUrl) {
        throw new Error("Failed to upload image");
      }

      // Update profile with new avatar URL
      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          avatar_url: imageUrl,
        })
        .eq("auth_user_id", user.id);

      if (updateError) throw updateError;

      toast.success(
        isGif || isWebP
          ? `${isGif ? "GIF" : "WebP"} berhasil diupload dengan animasi utuh! 🎉`
          : "Foto profile berhasil diupload!"
      );
      await refetchProfile(); // Refresh data
    } catch (error: any) {
      console.error("Error uploading image:", error);
      toast.error(error.message || "Gagal mengupload foto profile");
    } finally {
      setUploadingImage(false);
    }
  };

  // Handle cropped image - upload to server
  const handleCroppedImageUpload = async (croppedImageUrl: string, file: File) => {
    if (!user) return;

    setUploadingImage(true);
    setCroppedImage(croppedImageUrl);
    setCroppedFile(file);

    try {
      // Upload image to storage
      const imageUrl = await uploadImage(file, `avatars/${user.id}`);

      if (!imageUrl) {
        throw new Error("Failed to upload image");
      }

      // Update profile with new avatar URL
      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          avatar_url: imageUrl,
        })
        .eq("auth_user_id", user.id);

      if (updateError) throw updateError;

      toast.success("Foto profile berhasil diupload!");
      setAvatarCropModalOpen(false);
      setSelectedFile(null);
      setCroppedImage(null);
      setCroppedFile(null);
      await refetchProfile(); // Refresh data
    } catch (error: any) {
      console.error("Error uploading image:", error);
      toast.error(error.message || "Gagal mengupload foto profile");
    } finally {
      setUploadingImage(false);
    }
  };

  // Reset crop modal
  const handleResetCrop = () => {
    // Clean up blob URL to prevent memory leak
    if (croppedImage) {
      URL.revokeObjectURL(croppedImage);
    }
    setSelectedFile(null);
    setCroppedImage(null);
    setCroppedFile(null);
    setAvatarCropModalOpen(false);
  };

  // Process image to ensure it's square with proper aspect ratio
  const processImageForAvatar = (file: File): Promise<File> => {
    return new Promise((resolve, reject) => {
      const img = document.createElement("img");
      img.onload = () => {
        // Create a square canvas with the minimum dimension
        const canvas = document.createElement("canvas");
        const size = Math.min(img.width, img.height);
        canvas.width = size;
        canvas.height = size;

        // Calculate position to crop from center
        const offsetX = (img.width - size) / 2;
        const offsetY = (img.height - size) / 2;

        // Draw the image on the canvas (cropped to square)
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Could not get canvas context"));
          return;
        }

        ctx.drawImage(img, offsetX, offsetY, size, size, 0, 0, size, size);

        // Convert canvas to blob
        canvas.toBlob((blob) => {
          if (!blob) {
            reject(new Error("Could not create image blob"));
            return;
          }

          // Create a new file from the blob
          const processedFile = new File([blob], file.name, {
            type: file.type,
            lastModified: Date.now(),
          });

          resolve(processedFile);
        }, file.type);
      };

      img.onerror = () => {
        reject(new Error("Failed to load image"));
      };

      // Load the image from the file
      const url = URL.createObjectURL(file);
      img.src = url;
    });
  };

  const handleSignOut = async () => {
    try {
      setIsLoggingOut(true);
      await signOut();
      router.push("/");
    } catch (error) {
      console.error("Error signing out:", error);
      toast.error("Failed to sign out"); // Keep this as is since it's a system message
      setIsLoggingOut(false);
    }
  };

  const handleChangePassword = async () => {
    if (!user) return;

    // Validation
    if (
      !passwordData.currentPassword ||
      !passwordData.newPassword ||
      !passwordData.confirmPassword
    ) {
      toast.error("Semua field password harus diisi");
      return;
    }

    if (passwordData.newPassword.length < 6) {
      toast.error("Password baru harus minimal 6 karakter");
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error("Password baru dan konfirmasi password tidak cocok");
      return;
    }

    setSaving(true);
    try {
      // First, verify current password by signing in
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email!,
        password: passwordData.currentPassword,
      });

      if (signInError) {
        toast.error("Password lama tidak benar");
        setSaving(false);
        return;
      }

      // Update password
      const { error: updateError } = await supabase.auth.updateUser({
        password: passwordData.newPassword,
      });

      if (updateError) {
        throw updateError;
      }

      toast.success("Password berhasil diubah!");
      setChangePasswordModalOpen(false);
      setPasswordData({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (error: any) {
      console.error("Error changing password:", error);
      toast.error(error.message || "Gagal mengubah password");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user || !userProfile) return;

    // Verify confirmation text
    if (deleteConfirmText !== "DELETE") {
      toast.error('Ketik "DELETE" untuk mengkonfirmasi');
      return;
    }

    setSaving(true);
    try {
      // Get profile XID
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .eq("auth_user_id", user.id)
        .single();

      if (profileError || !profileData?.id) {
        throw new Error("Could not find profile");
      }

      const profileId = profileData.id;

      // Delete all related data (cascade will handle most, but we'll be explicit)
      // Note: Foreign keys with ON DELETE CASCADE should handle most deletions automatically

      // Delete quizzes created by user (will cascade to questions, answers, etc.)
      await supabase.from("quizzes").delete().eq("creator_id", profileId);

      // Delete game sessions hosted by user
      await supabase.from("game_sessions").delete().eq("host_id", profileId);

      // Delete learn sessions
      await supabase.from("learn_sessions").delete().eq("user_id", profileId);

      // Delete friendships
      await supabase
        .from("friendships")
        .delete()
        .or(`user_id.eq.${profileId},friend_id.eq.${profileId}`);

      // Delete reports created by user
      await supabase.from("reports").delete().eq("reporter_id", profileId);

      // Delete notifications
      await supabase.from("notifications").delete().eq("user_id", profileId);

      // Delete profile
      const { error: deleteProfileError } = await supabase
        .from("profiles")
        .delete()
        .eq("id", profileId);

      if (deleteProfileError) {
        throw deleteProfileError;
      }

      // Delete auth user (this is the final step)
      const { error: deleteAuthError } = await supabase.rpc("delete_user");

      if (deleteAuthError) {
        // If RPC doesn't exist, we'll need to delete via API
        console.warn(
          "RPC delete_user not found, user will need manual cleanup"
        );
      }

      toast.success("Akun berhasil dihapus");

      // Sign out and redirect
      await signOut();
      router.push("/");
    } catch (error: any) {
      console.error("Error deleting account:", error);
      toast.error(error.message || "Gagal menghapus akun");
    } finally {
      setSaving(false);
      setDeleteAccountModalOpen(false);
      setDeleteConfirmText("");
    }
  };

  if (authLoading || loading || isLoggingOut) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center">
        <div className="text-center text-blue-600">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-lg">{t("common.loading")}</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center">
        <Card className="w-full max-w-md shadow-2xl border-0">
          <CardContent className="p-8 text-center">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              {t("common.error")}
            </h2>
            <p className="text-gray-600 mb-4">
              {t("profile.messages.accessDenied")}
            </p>
            <Button
              onClick={() => router.push("/auth/login")}
              className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white"
            >
              {t("profile.actions.login")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Profile content with stats and edit modal
  const renderProfileContent = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      {/* Profile Header */}
      <Card className="border-0 shadow-lg rounded-2xl bg-gradient-to-br from-blue-50 to-purple-50">
        <CardContent className="p-8 relative">
          {/* Settings Icon - Top Right Corner */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <div className="absolute top-4 right-4 h-10 w-10 p-0 hover:cursor-pointer rounded-full bg-transparent border-none hover:bg-gray-100/50 transition-all duration-200 focus:outline-none focus-visible:ring-0">
                <Settings className="h-7 w-7 text-gray-600" />
              </div>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-48 md:w-64 shadow-lg rounded-xl border-gray-200 focus:outline-none focus-visible:ring-0"
            >
              <DropdownMenuLabel className="text-sm md:text-base font-semibold text-gray-700 px-2 py-1.5 md:px-3 md:py-2">
                Settings
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="bg-gray-200" />
              <DropdownMenuItem
                onClick={() => setEditModalOpen(true)}
                className="cursor-pointer hover:bg-blue-50 focus:bg-blue-50 focus:outline-none px-2 py-1.5 md:px-3 md:py-2.5 rounded-lg mx-1 md:mx-2 my-0.5 md:my-1"
              >
                <PencilLine className="mr-2 md:mr-3 h-4 md:h-5 w-4 md:w-5 text-blue-600" />
                <span className="font-medium text-sm md:text-base">
                  Edit Profile
                </span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={(e) => e.preventDefault()}
                className="cursor-pointer hover:bg-green-50 focus:bg-green-50 focus:outline-none px-2 py-1.5 md:px-3 md:py-2.5 rounded-lg mx-1 md:mx-2 my-0.5 md:my-1"
              >
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center">
                    {userProfile?.is_profile_public ? (
                      <Eye className="mr-2 md:mr-3 h-4 md:h-5 w-4 md:w-5 text-green-600" />
                    ) : (
                      <EyeOff className="mr-2 md:mr-3 h-4 md:h-5 w-4 md:w-5 text-gray-600" />
                    )}
                    <div>
                      <span className="font-medium text-sm md:text-base block">
                        {userProfile?.is_profile_public
                          ? "Public Profile"
                          : "Private Profile"}
                      </span>
                    </div>
                  </div>
                  <Toggle
                    checked={!(userProfile?.is_profile_public ?? true)}
                    onChange={async (e) => {
                      const newIsPublic = !e.target.checked;
                      toast.success(
                        newIsPublic
                          ? "Profile sekarang public"
                          : "Profile sekarang private"
                      );
                      try {
                        const { error } = await supabase
                          .from("profiles")
                          .update({ is_profile_public: newIsPublic })
                          .eq("auth_user_id", user.id);
                        if (error) throw error;
                        await refetchProfile();
                      } catch (error) {
                        console.error("Error updating privacy:", error);
                        toast.error("Gagal mengubah pengaturan privasi");
                      }
                    }}
                    size="large"
                  />
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setChangePasswordModalOpen(true)}
                className="cursor-pointer hover:bg-purple-50 focus:bg-purple-50 focus:outline-none px-2 py-1.5 md:px-3 md:py-2.5 rounded-lg mx-1 md:mx-2 my-0.5 md:my-1"
              >
                <Key className="mr-2 md:mr-3 h-4 md:h-5 w-4 md:w-5 text-purple-600" />
                <span className="font-medium text-sm md:text-base">
                  Ganti Password
                </span>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-gray-200 my-1 md:my-2" />
              <DropdownMenuItem
                onClick={() => setLogoutConfirmOpen(true)}
                className="cursor-pointer text-orange-600 hover:bg-orange-50 focus:bg-orange-50 focus:outline-none px-2 py-1.5 md:px-3 md:py-2.5 rounded-lg mx-1 md:mx-2 my-0.5 md:my-1"
              >
                <LogOut className="mr-2 md:mr-3 h-4 md:h-5 w-4 md:w-5" />
                <span className="font-medium text-sm md:text-base">Logout</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setDeleteAccountModalOpen(true)}
                className="cursor-pointer text-red-600 hover:bg-red-50 focus:bg-red-50 focus:outline-none px-2 py-1.5 md:px-3 md:py-2.5 rounded-lg mx-1 md:mx-2 my-0.5 md:my-1"
              >
                <Trash2 className="mr-2 md:mr-3 h-4 md:h-5 w-4 md:w-5" />
                <span className="font-medium text-sm md:text-base">
                  Hapus Akun
                </span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="flex flex-col md:flex-row items-center md:items-start space-y-6 md:space-y-0 md:space-x-8">
            {/* Avatar */}
            <div className="relative">
              <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-white shadow-xl">
                <Avatar className="w-full h-full">
                  {userProfile?.avatar_url ? (
                    <AvatarImage
                      src={userProfile.avatar_url}
                      alt={userProfile?.username}
                      className="object-cover w-full h-full"
                    />
                  ) : (
                    <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white text-4xl font-bold">
                      {userProfile?.username?.charAt(0).toUpperCase() || "U"}
                    </AvatarFallback>
                  )}
                </Avatar>
              </div>
            </div>

            {/* Profile Info */}
            <div className="flex-1 text-center md:text-left">
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                {userProfile?.fullname || userProfile?.username}
              </h1>
              <p className="text-xl text-gray-600 mb-1">
                @{userProfile?.username}
              </p>
              <p className="text-gray-500 mb-4">{userProfile?.email}</p>

              {/* Location and other info */}
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-sm text-gray-600">
                {userProfile?.country && userProfile.country !== "none" && (
                  <div className="flex items-center">
                    {countries.find((c) => c.value === userProfile.country)
                      ?.code && (
                      <span
                        className={`fi fi-${
                          countries.find((c) => c.value === userProfile.country)
                            ?.code
                        } mr-2`}
                        style={{ fontSize: "1.2em" }}
                      />
                    )}
                    <span>
                      {
                        countries.find((c) => c.value === userProfile.country)
                          ?.label
                      }
                    </span>
                  </div>
                )}

                {userProfile?.organization && (
                  <div className="flex items-center">
                    <School className="w-4 h-4 mr-2" />
                    <span>{userProfile.organization}</span>
                  </div>
                )}

                {userProfile?.birthdate && (
                  <div className="flex items-center">
                    <Gift className="w-4 h-4 mr-2" />
                    <span>
                      {new Date(userProfile.birthdate).toLocaleDateString(
                        "en-GB",
                        {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        }
                      )}
                      {(() => {
                        const age = calculateAge(userProfile.birthdate);
                        return age ? ` (${age} tahun)` : "";
                      })()}
                    </span>
                  </div>
                )}

                {userProfile?.created_at && (
                  <div className="flex items-center">
                    <Calendar className="w-4 h-4 mr-2" />
                    <span>
                      Bergabung{" "}
                      {new Date(userProfile.created_at).toLocaleDateString(
                        "en-GB",
                        {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        }
                      )}
                    </span>
                  </div>
                )}

                {userProfile?.address && (
                  <div className="flex items-center justify-center md:justify-start">
                    <MapPin className="w-5 h-5 mr-2 flex-shrink-0" />
                    <span className="text-center md:text-left">
                      {userProfile.address}
                    </span>
                  </div>
                )}
              </div>

              {/* Social Stats */}
              <div className="flex items-center justify-center md:justify-start gap-6 mt-6 pt-6 border-t border-gray-200">
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900">
                    {followingCount}
                  </div>
                  <div className="text-sm text-gray-600">Following</div>
                </div>
                <div className="w-px h-12 bg-gray-300"></div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900">
                    {followersCount}
                  </div>
                  <div className="text-sm text-gray-600">Followers</div>
                </div>
                <div className="w-px h-12 bg-gray-300"></div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900">
                    {followsCount}
                  </div>
                  <div className="text-sm text-gray-600">Friends</div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats Cards - Always visible in own profile */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <Card className="border-0 shadow-lg rounded-2xl bg-gradient-to-br from-blue-50 to-blue-100">
          <CardContent className="p-6 text-center">
            <FileText className="w-8 h-8 text-blue-600 mx-auto mb-2" />
            <div className="text-2xl font-bold text-blue-900">
              {userStats.totalQuizzes}
            </div>
            <div className="text-sm text-blue-700">Quiz Dibuat</div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg rounded-2xl bg-gradient-to-br from-purple-50 to-purple-100">
          <CardContent className="p-6 text-center">
            <Play className="w-8 h-8 text-purple-600 mx-auto mb-2" />
            <div className="text-2xl font-bold text-purple-900">
              {userStats.totalPlays}
            </div>
            <div className="text-sm text-purple-700">Permainan</div>
          </CardContent>
        </Card>

        {/* Badges Section */}
        {userStats.badges.length > 0 && (
          <Card className="border-0 shadow-lg rounded-2xl bg-gradient-to-br from-yellow-50 to-orange-100 col-span-2 md:col-span-1">
            <CardHeader>
              <CardTitle className="flex items-center text-xl text-orange-900">
                <Trophy className="w-6 h-6 mr-2 text-yellow-600" />
                Badges & Achievements
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-3">
                {userStats.badges.map((badge, index) => (
                  <Badge
                    key={index}
                    className="bg-gradient-to-r from-yellow-400 to-orange-500 text-white px-4 py-2 rounded-xl font-medium shadow-md"
                  >
                    <Star className="w-4 h-4 mr-1" />
                    {badge}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Additional Profile Content Space */}
      <div className="space-y-6">
        {/* This space can be used for additional profile content */}
      </div>

      {/* Location Map */}
      {userProfile?.latitude && userProfile?.longitude && (
        <Card className="border-0 shadow-lg rounded-2xl">
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-xl">
              <div className="flex items-center">
                <MapPin className="w-6 h-6 mr-2 text-blue-500" />
                Lokasi
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setFullscreenMapOpen(true)}
                className="hover:bg-blue-50 text-blue-600"
              >
                <Maximize2 className="w-5 h-5" />
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <DynamicLocationMap
              latitude={Number(userProfile.latitude)}
              longitude={Number(userProfile.longitude)}
              address={userProfile.address || undefined}
              height="300px"
              zoom={14}
              disableZoomControl={true}
            />
          </CardContent>
        </Card>
      )}

      {/* Edit Profile Dialog */}
      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              Edit Profile
            </DialogTitle>
          </DialogHeader>
          {renderEditForm()}
        </DialogContent>
      </Dialog>

      {/* Change Password Dialog */}
      <Dialog
        open={changePasswordModalOpen}
        onOpenChange={setChangePasswordModalOpen}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              Ganti Password
            </DialogTitle>
            <DialogDescription>
              Masukkan password lama dan password baru Anda
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 -mt-4">
            <div className="space-y-2">
              <Label htmlFor="currentPassword">Password Lama</Label>
              <div className="relative">
                <Key className="absolute left-4 top-4 h-5 w-5 text-gray-400" />
                <Input
                  id="currentPassword"
                  type="password"
                  value={passwordData.currentPassword}
                  onChange={(e) =>
                    setPasswordData({
                      ...passwordData,
                      currentPassword: e.target.value,
                    })
                  }
                  className="pl-12 h-12 border-2 border-gray-200 focus:border-blue-500 rounded-xl"
                  placeholder="Masukkan password lama"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="newPassword">Password Baru</Label>
              <div className="relative">
                <Key className="absolute left-4 top-4 h-5 w-5 text-gray-400" />
                <Input
                  id="newPassword"
                  type="password"
                  value={passwordData.newPassword}
                  onChange={(e) =>
                    setPasswordData({
                      ...passwordData,
                      newPassword: e.target.value,
                    })
                  }
                  className="pl-12 h-12 border-2 border-gray-200 focus:border-blue-500 rounded-xl"
                  placeholder="Minimal 6 karakter"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Konfirmasi Password Baru</Label>
              <div className="relative">
                <Key className="absolute left-4 top-4 h-5 w-5 text-gray-400" />
                <Input
                  id="confirmPassword"
                  type="password"
                  value={passwordData.confirmPassword}
                  onChange={(e) =>
                    setPasswordData({
                      ...passwordData,
                      confirmPassword: e.target.value,
                    })
                  }
                  className="pl-12 h-12 border-2 border-gray-200 focus:border-blue-500 rounded-xl"
                  placeholder="Ketik ulang password baru"
                />
              </div>
            </div>
            <div className="flex space-x-3 pt-4">
              <Button
                variant="outline"
                onClick={() => {
                  setChangePasswordModalOpen(false);
                  setPasswordData({
                    currentPassword: "",
                    newPassword: "",
                    confirmPassword: "",
                  });
                }}
                className="flex-1 h-12 border-2 border-gray-200 rounded-xl"
                disabled={saving}
              >
                Batal
              </Button>
              <Button
                onClick={handleChangePassword}
                className="flex-1 h-12 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-xl"
                disabled={saving}
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  "Ganti Password"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Account Dialog */}
      <Dialog
        open={deleteAccountModalOpen}
        onOpenChange={setDeleteAccountModalOpen}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-red-600">
              Hapus Akun Permanen
            </DialogTitle>
            <DialogDescription className="text-red-600">
              Peringatan: Tindakan ini tidak dapat dibatalkan!
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-2">
              <p className="text-sm text-red-800 font-medium">
                Menghapus akun akan menghapus:
              </p>
              <ul className="text-sm text-red-700 space-y-1 list-disc list-inside">
                <li>Semua quiz yang Anda buat</li>
                <li>Semua riwayat permainan</li>
                <li>Semua koneksi dan pertemanan</li>
                <li>Semua data pribadi Anda</li>
              </ul>
            </div>
            <div className="space-y-2">
              <Label htmlFor="deleteConfirm">
                Ketik <span className="font-bold text-red-600">HAPUS</span>{" "}
                untuk konfirmasi
              </Label>
              <Input
                id="deleteConfirm"
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                className="h-12 border-2 border-red-200 focus:border-red-500 rounded-xl"
                placeholder="Ketik HAPUS"
              />
            </div>
            <div className="flex space-x-3 pt-4">
              <Button
                variant="outline"
                onClick={() => {
                  setDeleteAccountModalOpen(false);
                  setDeleteConfirmText("");
                }}
                className="flex-1 h-12 border-2 border-gray-200 rounded-xl"
                disabled={saving}
              >
                Batal
              </Button>
              <Button
                onClick={handleDeleteAccount}
                className="flex-1 h-12 bg-red-600 hover:bg-red-700 text-white rounded-xl"
                disabled={saving || deleteConfirmText !== "HAPUS"}
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Menghapus...
                  </>
                ) : (
                  "Hapus Akun"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Logout Confirmation Dialog */}
      <Dialog open={logoutConfirmOpen} onOpenChange={setLogoutConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="space-y-2">
            <DialogTitle className="text-2xl font-bold text-red-500">
              Logout
            </DialogTitle>
            <DialogDescription className="text-base">
              Apakah Anda yakin ingin keluar dari akun?
            </DialogDescription>
          </DialogHeader>
          <div className="pt-0">
            <div className="flex space-x-3">
              <Button
                variant="outline"
                onClick={() => setLogoutConfirmOpen(false)}
                className="flex-1 h-12 border-2 border-gray-200 rounded-xl"
              >
                Batal
              </Button>
              <Button
                onClick={() => {
                  setLogoutConfirmOpen(false);
                  handleSignOut();
                }}
                className="flex-1 h-12 bg-red-500 hover:bg-red-600 text-white rounded-xl"
              >
                <LogOut className="w-4 h-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Fullscreen Map Dialog */}
      <Dialog open={fullscreenMapOpen} onOpenChange={setFullscreenMapOpen}>
        <DialogContent className="max-w-[95vw] max-h-[95vh] w-full h-full p-0">
          <div className="relative w-full h-full">
            {/* Close Button */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setFullscreenMapOpen(false)}
              className="absolute top-4 right-4 z-50 bg-white hover:bg-gray-100 rounded-full shadow-lg"
            >
              <X className="w-5 h-5" />
            </Button>

            {/* Fullscreen Map */}
            {userProfile?.latitude && userProfile?.longitude && (
              <DynamicLocationMap
                latitude={Number(userProfile.latitude)}
                longitude={Number(userProfile.longitude)}
                address={userProfile.address || undefined}
                height="100%"
                zoom={14}
                disableZoomControl={false}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </motion.div>
  );

  // Friends content
  const renderFriendsContent = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      {/* Friends List - Full Width */}
      <FollowsList />
    </motion.div>
  );

  // Quizzes content
  const renderQuizzesContent = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <h2 className="text-2xl font-bold text-gray-900">Quiz Saya</h2>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
          {/* Search Bar */}
          <div className="flex items-center space-x-2">
            <div className="relative flex-1 min-w-[280px]">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                type="text"
                placeholder="Cari quiz..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                className="pl-10 pr-4 h-10 border-2 border-gray-200 focus:border-blue-500 rounded-xl"
              />
            </div>
            <Button
              onClick={executeSearch}
              variant="outline"
              size="sm"
              className="h-10 px-4 border-2 border-gray-200 hover:border-blue-300 rounded-xl"
            >
              <Search className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Results Info */}
      <div className="flex justify-between items-center">
        <div className="text-sm text-gray-600">
          Menampilkan {filteredQuizzes.length} quiz dari {userQuizzes.length}{" "}
          total quiz
          {searchQuery && ` untuk "${searchQuery}"`}
          {quizTotalPages > 1 && (
            <span className="ml-1">
              (Halaman {quizCurrentPage} dari {quizTotalPages})
            </span>
          )}
        </div>
      </div>

      {userQuizzes.length === 0 ? (
        <Card className="border-0 shadow-lg rounded-2xl">
          <CardContent className="p-12 text-center">
            <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-600 mb-2">
              Belum ada quiz
            </h3>
            <p className="text-gray-500 mb-6">
              Mulai membuat quiz pertama Anda!
            </p>
            <Button
              onClick={() => router.push("/create")}
              className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-xl"
            >
              Buat Quiz Sekarang
            </Button>
          </CardContent>
        </Card>
      ) : filteredQuizzes.length === 0 ? (
        <Card className="border-0 shadow-lg rounded-2xl">
          <CardContent className="p-12 text-center">
            <Search className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-600 mb-2">
              Tidak ada quiz ditemukan
            </h3>
            <p className="text-gray-500 mb-6">
              Coba ubah kata kunci pencarian Anda
            </p>
            <Button
              onClick={() => {
                setSearchQuery("");
                updateQuizPagination(userQuizzes, "");
              }}
              variant="outline"
              className="rounded-xl"
            >
              Reset Pencarian
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {getCurrentPageQuizzes().map((quiz, index) => (
              <motion.div
                key={quiz.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: index * 0.1 }}
                whileHover={{ y: -4, scale: 1.02 }}
                className="h-full"
              >
                <Card className="bg-white hover:shadow-2xl transition-all duration-500 border-0 shadow-lg rounded-3xl overflow-hidden group relative h-full flex flex-col">
                  {/* Background Image Section */}
                  <div className="relative h-48 overflow-hidden flex-shrink-0">
                    {renderDashboardQuizImage(quiz)}
                  </div>

                  {/* White Content Section */}
                  <CardContent className="p-6 bg-white relative -mt-6 rounded-t-3xl z-30 flex-1 flex flex-col">
                    {/* Avatar */}
                    <motion.div
                      className="absolute -top-10 left-6 z-40"
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: 0.2 }}
                    >
                      <Avatar className="w-16 h-16 border-4 border-white shadow-xl ring-4 ring-purple-100">
                        {userProfile?.avatar_url ? (
                          <AvatarImage
                            src={userProfile.avatar_url}
                            alt={userProfile?.username || ""}
                            className="object-cover w-full h-full"
                          />
                        ) : (
                          <AvatarFallback className="bg-gradient-to-br from-purple-500 to-pink-600 text-white font-bold">
                            {userProfile?.username?.charAt(0).toUpperCase() ||
                              "U"}
                          </AvatarFallback>
                        )}
                      </Avatar>
                    </motion.div>

                    {/* Content */}
                    <div className="pt-8 flex-1 flex flex-col">
                      <motion.h3
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.3 }}
                        className="text-xl font-bold text-gray-900 mb-2 line-clamp-2"
                      >
                        {quiz.title}
                      </motion.h3>

                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.4 }}
                        className="flex items-center text-sm text-gray-600 mb-4"
                      >
                        <span>Quiz Pribadi</span>
                        <span className="mx-2">•</span>
                        <span>{formatTimeAgo(quiz.created_at)}</span>
                      </motion.div>

                      {/* Quiz Info Pills */}
                      <div className="flex flex-wrap items-center gap-2 mb-4">
                        {/* Question Count */}
                        <div className="flex items-center bg-blue-50 text-blue-700 px-2 py-1 rounded-lg text-xs font-medium">
                          <HelpCircle className="w-3 h-3 mr-1" />
                          {quiz.questionCount || 0} soal
                        </div>

                        {/* Category */}
                        {quiz.category && (
                          <div className="flex items-center bg-purple-50 text-purple-700 px-2 py-1 rounded-lg text-xs font-medium">
                            <Tag className="w-3 h-3 mr-1" />
                            {getCategoryDisplay(quiz.category)}
                          </div>
                        )}

                        {/* Language */}
                        {quiz.language && (
                          <div className="flex items-center bg-green-50 text-green-700 px-2 py-1 rounded-lg text-xs font-medium">
                            <span
                              className={`${
                                getLanguageDisplay(quiz.language).flag
                              } mr-1`}
                              style={{ fontSize: "0.8em" }}
                            />
                            {getLanguageDisplay(quiz.language).name}
                          </div>
                        )}
                      </div>

                      {/* Action Buttons - Clean dan terorganisir */}
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.7 }}
                        className="flex flex-col space-y-3 mt-auto"
                      >
                        {/* Secondary Actions Row */}
                        <div className="flex space-x-3">
                          <Button
                            onClick={() => router.push(`/edit/${quiz.id}`)}
                            variant="outline"
                            className="flex-1 border-2 border-purple-300 text-purple-700 hover:bg-purple-50 hover:border-purple-400 shadow-lg hover:shadow-xl rounded-xl py-3 font-semibold transition-all duration-200"
                          >
                            <div className="flex items-center justify-center space-x-2">
                              <Edit className="w-4 h-4" />
                              <span>Edit</span>
                            </div>
                          </Button>
                          <Button
                            onClick={() => {
                              // Handle delete with confirmation
                              if (confirm(`Hapus quiz "${quiz.title}"?`)) {
                                // Add delete logic here
                                // Delete quiz functionality would be implemented here
                              }
                            }}
                            variant="destructive"
                            className="flex-1 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 rounded-xl py-3 font-semibold"
                          >
                            <div className="flex items-center justify-center space-x-2">
                              <Trash2 className="w-4 h-4" />
                              <span>Hapus</span>
                            </div>
                          </Button>
                        </div>
                      </motion.div>

                      {/* Warning Message */}
                      {(!quiz.questionCount || quiz.questionCount === 0) && (
                        <motion.p
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: 0.9 }}
                          className="text-xs text-amber-600 mt-3 text-center bg-amber-50 rounded-xl py-2 px-3 font-medium border border-amber-200"
                        >
                          Quiz ini belum memiliki soal
                        </motion.p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>

          {/* Quiz Pagination */}
          {quizTotalPages > 1 && (
            <div className="flex justify-center mt-8">
              <Pagination>
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      onClick={() =>
                        quizCurrentPage > 1 && goToQuizPage(quizCurrentPage - 1)
                      }
                      className={
                        quizCurrentPage === 1
                          ? "pointer-events-none opacity-50"
                          : "cursor-pointer"
                      }
                    />
                  </PaginationItem>

                  {Array.from({ length: quizTotalPages }, (_, i) => {
                    const page = i + 1;
                    if (
                      page === 1 ||
                      page === quizTotalPages ||
                      (page >= quizCurrentPage - 1 &&
                        page <= quizCurrentPage + 1)
                    ) {
                      return (
                        <PaginationItem key={page}>
                          <PaginationLink
                            onClick={() => goToQuizPage(page)}
                            isActive={quizCurrentPage === page}
                            className="cursor-pointer"
                          >
                            {page}
                          </PaginationLink>
                        </PaginationItem>
                      );
                    } else if (
                      page === quizCurrentPage - 2 ||
                      page === quizCurrentPage + 2
                    ) {
                      return (
                        <PaginationItem key={page}>
                          <PaginationEllipsis />
                        </PaginationItem>
                      );
                    }
                    return null;
                  })}

                  <PaginationItem>
                    <PaginationNext
                      onClick={() =>
                        quizCurrentPage < quizTotalPages &&
                        goToQuizPage(quizCurrentPage + 1)
                      }
                      className={
                        quizCurrentPage === quizTotalPages
                          ? "pointer-events-none opacity-50"
                          : "cursor-pointer"
                      }
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          )}
        </>
      )}
    </motion.div>
  );

  // Favorites content
  const renderFavoritesContent = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <h2 className="text-2xl font-bold text-gray-900">Favorite Quiz</h2>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
          {/* Search Bar */}
          <div className="flex items-center space-x-2">
            <div className="relative flex-1 min-w-[280px]">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                type="text"
                placeholder="Cari quiz favorit..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                className="pl-10 pr-4 h-10 border-2 border-gray-200 focus:border-blue-500 rounded-xl"
              />
            </div>
            <Button
              onClick={executeSearch}
              variant="outline"
              size="sm"
              className="h-10 px-4 border-2 border-gray-200 hover:border-blue-300 rounded-xl"
            >
              <Search className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Results Info */}
      <div className="flex justify-between items-center">
        <div className="text-sm text-gray-600">
          Menampilkan {filteredFavoriteQuizzes.length} quiz dari{" "}
          {favoriteQuizzes.length} total quiz favorit
          {searchQuery && ` untuk "${searchQuery}"`}
          {favoriteTotalPages > 1 && (
            <span className="ml-1">
              (Halaman {favoriteCurrentPage} dari {favoriteTotalPages})
            </span>
          )}
        </div>
      </div>

      {favoriteQuizzes.length === 0 ? (
        <Card className="border-0 shadow-lg rounded-2xl">
          <CardContent className="p-12 text-center">
            <Heart className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-600 mb-2">
              Belum ada quiz favorit
            </h3>
            <p className="text-gray-500 mb-6">
              Tambahkan quiz ke favorit untuk memudahkan akses nanti!
            </p>
            <Button
              onClick={() => router.push("/dashboard")}
              className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-xl"
            >
              Jelajahi Quiz
            </Button>
          </CardContent>
        </Card>
      ) : filteredFavoriteQuizzes.length === 0 ? (
        <Card className="border-0 shadow-lg rounded-2xl">
          <CardContent className="p-12 text-center">
            <Search className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-600 mb-2">
              Tidak ada quiz favorit ditemukan
            </h3>
            <p className="text-gray-500 mb-6">
              Coba ubah kata kunci pencarian Anda
            </p>
            <Button
              onClick={() => {
                setSearchQuery("");
                updateFavoritePagination(favoriteQuizzes, "");
              }}
              variant="outline"
              className="rounded-xl"
            >
              Reset Pencarian
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {getCurrentPageFavoriteQuizzes().map((quiz, index) => (
              <motion.div
                key={quiz.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: index * 0.1 }}
                whileHover={{ y: -4, scale: 1.02 }}
                className="h-full"
              >
                <Card className="bg-white hover:shadow-2xl transition-all duration-500 border-0 shadow-lg rounded-3xl overflow-hidden group relative h-full flex flex-col">
                  {/* Background Image Section */}
                  <div className="relative h-48 overflow-hidden flex-shrink-0">
                    {renderDashboardQuizImage(quiz)}
                  </div>

                  {/* White Content Section */}
                  <CardContent className="p-6 bg-white relative -mt-6 rounded-t-3xl z-30 flex-1 flex flex-col">
                    {/* Avatar */}
                    <motion.div
                      className="absolute -top-10 left-6 z-40"
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: 0.2 }}
                    >
                      <Avatar className="w-16 h-16 border-4 border-white shadow-xl ring-4 ring-purple-100">
                        {quiz.profiles?.avatar_url ? (
                          <AvatarImage
                            src={quiz.profiles.avatar_url}
                            alt={quiz.profiles?.username || ""}
                            className="object-cover w-full h-full"
                          />
                        ) : (
                          <AvatarFallback className="bg-gradient-to-br from-purple-500 to-pink-600 text-white font-bold">
                            {quiz.profiles?.username?.charAt(0).toUpperCase() ||
                              "U"}
                          </AvatarFallback>
                        )}
                      </Avatar>
                    </motion.div>

                    {/* Content */}
                    <div className="pt-8 flex-1 flex flex-col">
                      <motion.h3
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.3 }}
                        className="text-xl font-bold text-gray-900 mb-2 line-clamp-2"
                      >
                        {quiz.title}
                      </motion.h3>

                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.4 }}
                        className="flex items-center text-sm text-gray-600 mb-4"
                      >
                        <span>Oleh {quiz.profiles?.username}</span>
                        <span className="mx-2">•</span>
                        <span>{formatTimeAgo(quiz.created_at)}</span>
                      </motion.div>

                      {/* Quiz Info Pills */}
                      <div className="flex flex-wrap items-center gap-2 mb-4">
                        {/* Question Count */}
                        <div className="flex items-center bg-blue-50 text-blue-700 px-2 py-1 rounded-lg text-xs font-medium">
                          <HelpCircle className="w-3 h-3 mr-1" />
                          {quiz.questionCount || 0} soal
                        </div>

                        {/* Category */}
                        {quiz.category && (
                          <div className="flex items-center bg-purple-50 text-purple-700 px-2 py-1 rounded-lg text-xs font-medium">
                            <Tag className="w-3 h-3 mr-1" />
                            {getCategoryDisplay(quiz.category)}
                          </div>
                        )}

                        {/* Language */}
                        {quiz.language && (
                          <div className="flex items-center bg-green-50 text-green-700 px-2 py-1 rounded-lg text-xs font-medium">
                            <span
                              className={`${
                                getLanguageDisplay(quiz.language).flag
                              } mr-1`}
                              style={{ fontSize: "0.8em" }}
                            />
                            {getLanguageDisplay(quiz.language).name}
                          </div>
                        )}
                      </div>

                      {/* Action Buttons */}
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.7 }}
                        className="flex flex-col space-y-3 mt-auto"
                      >
                        {/* Primary Actions Row */}
                        <div className="flex space-x-3">
                          <Button
                            onClick={() =>
                              router.push(`/host/${quiz.id}/settings`)
                            }
                            className="flex-1 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white shadow-lg hover:shadow-xl rounded-xl py-3 font-semibold transition-all duration-200"
                            disabled={
                              !quiz.questionCount || quiz.questionCount === 0
                            }
                          >
                            <div className="flex items-center justify-center space-x-2">
                              <Play className="w-4 h-4" />
                              <span>Host</span>
                            </div>
                          </Button>
                          <Button
                            onClick={() =>
                              router.push(`/learn/${quiz.id}/settings`)
                            }
                            variant="outline"
                            className="flex-1 border-2 border-green-300 text-green-700 hover:bg-green-50 hover:border-green-400 shadow-lg hover:shadow-xl rounded-xl py-3 font-semibold transition-all duration-200"
                            disabled={
                              !quiz.questionCount || quiz.questionCount === 0
                            }
                          >
                            <div className="flex items-center justify-center space-x-2">
                              <Eye className="w-4 h-4" />
                              <span>Tryout</span>
                            </div>
                          </Button>
                        </div>
                      </motion.div>

                      {/* Warning Message */}
                      {(!quiz.questionCount || quiz.questionCount === 0) && (
                        <motion.p
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: 0.9 }}
                          className="text-xs text-amber-600 mt-3 text-center bg-amber-50 rounded-xl py-2 px-3 font-medium border border-amber-200"
                        >
                          Quiz ini belum memiliki soal
                        </motion.p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>

          {/* Favorite Quiz Pagination */}
          {favoriteTotalPages > 1 && (
            <div className="flex justify-center mt-8">
              <Pagination>
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      onClick={() =>
                        favoriteCurrentPage > 1 &&
                        goToFavoritePage(favoriteCurrentPage - 1)
                      }
                      className={
                        favoriteCurrentPage === 1
                          ? "pointer-events-none opacity-50"
                          : "cursor-pointer"
                      }
                    />
                  </PaginationItem>

                  {Array.from({ length: favoriteTotalPages }, (_, i) => {
                    const page = i + 1;
                    if (
                      page === 1 ||
                      page === favoriteTotalPages ||
                      (page >= favoriteCurrentPage - 1 &&
                        page <= favoriteCurrentPage + 1)
                    ) {
                      return (
                        <PaginationItem key={page}>
                          <PaginationLink
                            onClick={() => goToFavoritePage(page)}
                            isActive={favoriteCurrentPage === page}
                            className="cursor-pointer"
                          >
                            {page}
                          </PaginationLink>
                        </PaginationItem>
                      );
                    } else if (
                      page === favoriteCurrentPage - 2 ||
                      page === favoriteCurrentPage + 2
                    ) {
                      return (
                        <PaginationItem key={page}>
                          <PaginationEllipsis />
                        </PaginationItem>
                      );
                    }
                    return null;
                  })}

                  <PaginationItem>
                    <PaginationNext
                      onClick={() =>
                        favoriteCurrentPage < favoriteTotalPages &&
                        goToFavoritePage(favoriteCurrentPage + 1)
                      }
                      className={
                        favoriteCurrentPage === favoriteTotalPages
                          ? "pointer-events-none opacity-50"
                          : "cursor-pointer"
                      }
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          )}
        </>
      )}
    </motion.div>
  );

  // Security content
  const renderSecurityContent = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <h2 className="text-2xl font-bold text-gray-900">Keamanan Akun</h2>

      <Card className="border-0 shadow-lg rounded-2xl">
        <CardHeader>
          <CardTitle className="flex items-center text-xl">
            <Shield className="w-6 h-6 mr-2 text-blue-500" />
            Pengaturan Keamanan
          </CardTitle>
          <CardDescription>
            Kelola password dan keamanan akun Anda
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Dialog
            open={changePasswordModalOpen}
            onOpenChange={setChangePasswordModalOpen}
          >
            <DialogTrigger asChild>
              <Button
                variant="outline"
                className="w-full justify-start h-14 border-2 border-gray-200 hover:border-blue-300 hover:bg-blue-50 rounded-xl transition-all duration-200"
              >
                <Key className="w-5 h-5 mr-3 text-blue-500" />
                <div className="text-left">
                  <div className="font-medium">Ganti Password</div>
                  <div className="text-sm text-gray-500">
                    Update password akun Anda
                  </div>
                </div>
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  Ganti Password
                </DialogTitle>
                <DialogDescription>
                  Masukkan password lama dan password baru Anda
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="currentPassword">Password Lama</Label>
                  <div className="relative">
                    <Key className="absolute left-4 top-4 h-5 w-5 text-gray-400" />
                    <Input
                      id="currentPassword"
                      type="password"
                      value={passwordData.currentPassword}
                      onChange={(e) =>
                        setPasswordData({
                          ...passwordData,
                          currentPassword: e.target.value,
                        })
                      }
                      className="pl-12 h-12 border-2 border-gray-200 focus:border-blue-500 rounded-xl"
                      placeholder="Masukkan password lama"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="newPassword">Password Baru</Label>
                  <div className="relative">
                    <Key className="absolute left-4 top-4 h-5 w-5 text-gray-400" />
                    <Input
                      id="newPassword"
                      type="password"
                      value={passwordData.newPassword}
                      onChange={(e) =>
                        setPasswordData({
                          ...passwordData,
                          newPassword: e.target.value,
                        })
                      }
                      className="pl-12 h-12 border-2 border-gray-200 focus:border-blue-500 rounded-xl"
                      placeholder="Minimal 6 karakter"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">
                    Konfirmasi Password Baru
                  </Label>
                  <div className="relative">
                    <Key className="absolute left-4 top-4 h-5 w-5 text-gray-400" />
                    <Input
                      id="confirmPassword"
                      type="password"
                      value={passwordData.confirmPassword}
                      onChange={(e) =>
                        setPasswordData({
                          ...passwordData,
                          confirmPassword: e.target.value,
                        })
                      }
                      className="pl-12 h-12 border-2 border-gray-200 focus:border-blue-500 rounded-xl"
                      placeholder="Ketik ulang password baru"
                    />
                  </div>
                </div>
                <div className="flex space-x-3 pt-4">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setChangePasswordModalOpen(false);
                      setPasswordData({
                        currentPassword: "",
                        newPassword: "",
                        confirmPassword: "",
                      });
                    }}
                    className="flex-1 h-12 border-2 border-gray-200 rounded-xl"
                    disabled={saving}
                  >
                    Batal
                  </Button>
                  <Button
                    onClick={handleChangePassword}
                    className="flex-1 h-12 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white rounded-xl"
                    disabled={saving}
                  >
                    {saving ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Menyimpan...
                      </>
                    ) : (
                      "Ganti Password"
                    )}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <Button
            variant="outline"
            className="w-full justify-start h-14 border-2 border-orange-200 hover:border-orange-300 hover:bg-orange-50 rounded-xl transition-all duration-200 text-orange-600"
            onClick={handleSignOut}
          >
            <LogOut className="w-5 h-5 mr-3 text-orange-500" />
            <div className="text-left">
              <div className="font-medium">Logout</div>
              <div className="text-sm text-gray-500">Keluar dari akun ini</div>
            </div>
          </Button>
        </CardContent>
      </Card>

      {/* Danger Zone */}
      <Card className="border-0 shadow-lg rounded-2xl border-red-200">
        <CardHeader>
          <CardTitle className="flex items-center text-xl text-red-600">
            <Trash2 className="w-6 h-6 mr-2" />
            Danger Zone
          </CardTitle>
          <CardDescription>
            Tindakan berikut tidak dapat dibatalkan
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Dialog
            open={deleteAccountModalOpen}
            onOpenChange={setDeleteAccountModalOpen}
          >
            <DialogTrigger asChild>
              <Button
                variant="outline"
                className="w-full justify-start h-14 border-2 border-red-200 hover:border-red-300 hover:bg-red-50 rounded-xl transition-all duration-200 text-red-600"
              >
                <Trash2 className="w-5 h-5 mr-3 text-red-500" />
                <div className="text-left">
                  <div className="font-medium">Hapus Akun</div>
                  <div className="text-sm text-gray-500">
                    Hapus akun secara permanen
                  </div>
                </div>
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle className="text-2xl font-bold text-red-600">
                  Hapus Akun Permanen
                </DialogTitle>
                <DialogDescription className="text-red-600">
                  Peringatan: Tindakan ini tidak dapat dibatalkan!
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-2">
                  <p className="text-sm text-red-800 font-medium">
                    Menghapus akun akan menghapus:
                  </p>
                  <ul className="text-sm text-red-700 space-y-1 list-disc list-inside">
                    <li>Semua quiz yang Anda buat</li>
                    <li>Semua riwayat permainan</li>
                    <li>Semua koneksi dan pertemanan</li>
                    <li>Semua data pribadi Anda</li>
                  </ul>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="deleteConfirm" className="text-gray-700">
                    Ketik <span className="font-bold text-red-600">DELETE</span>{" "}
                    untuk mengkonfirmasi
                  </Label>
                  <Input
                    id="deleteConfirm"
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    className="h-12 border-2 border-red-200 focus:border-red-500 rounded-xl"
                    placeholder="DELETE"
                  />
                </div>
                <div className="flex space-x-3 pt-4">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setDeleteAccountModalOpen(false);
                      setDeleteConfirmText("");
                    }}
                    className="flex-1 h-12 border-2 border-gray-200 rounded-xl"
                    disabled={saving}
                  >
                    Batal
                  </Button>
                  <Button
                    onClick={handleDeleteAccount}
                    className="flex-1 h-12 bg-red-600 hover:bg-red-700 text-white rounded-xl"
                    disabled={saving || deleteConfirmText !== "DELETE"}
                  >
                    {saving ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Menghapus...
                      </>
                    ) : (
                      <>
                        <Trash2 className="w-4 h-4 mr-2" />
                        Hapus Akun
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </CardContent>
      </Card>
    </motion.div>
  );

  // Edit form in modal
  const renderEditForm = () => (
    <div className="space-y-4 py-4">
      {/* Avatar Upload - Moved to top */}
      <div className="space-y-2">
        <Label className="text-gray-700 font-medium">Foto Profile</Label>
        <div className="flex justify-center">
          <div className="relative">
            <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-black shadow-xl">
              <Avatar className="w-full h-full">
                {userProfile?.avatar_url ? (
                  <AvatarImage
                    src={userProfile.avatar_url}
                    alt={userProfile?.username}
                    className="object-cover w-full h-full"
                  />
                ) : (
                  <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white text-4xl font-bold">
                    {userProfile?.username?.charAt(0).toUpperCase() || "U"}
                  </AvatarFallback>
                )}
              </Avatar>
            </div>
            <label
              htmlFor="avatar-upload-modal"
              className="absolute bottom-0 right-0 bg-blue-500 hover:bg-blue-600 text-white p-2 rounded-full cursor-pointer shadow-md transition-all duration-200"
            >
              {uploadingImage ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Camera className="w-5 h-5" />
              )}
            </label>
            <input
              type="file"
              id="avatar-upload-modal"
              className="hidden"
              accept="image/*"
              onChange={handleImageUpload}
              disabled={uploadingImage}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="username" className="text-gray-700 font-medium">
            Username
          </Label>
          <div className="relative">
            <User className="absolute left-4 top-4 h-5 w-5 text-gray-400" />
            <Input
              id="username"
              name="username"
              type="text"
              value={formData.username}
              onChange={handleInputChange}
              className={`pl-12 pr-10 h-12 border-2 rounded-xl ${
                formData.username && formData.username !== userProfile?.username
                  ? usernameValidation.isValid
                    ? "border-green-500 focus:border-green-600"
                    : "border-red-500 focus:border-red-600"
                  : "border-gray-200 focus:border-blue-500"
              }`}
              required
            />
            {/* Validation indicator */}
            {formData.username &&
              formData.username !== userProfile?.username && (
                <div className="absolute right-4 top-4 h-5 w-5 flex items-center justify-center">
                  {usernameValidation.isChecking ? (
                    <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                  ) : usernameValidation.isValid ? (
                    <div className="h-4 w-4 rounded-full bg-green-500 flex items-center justify-center">
                      <svg
                        className="h-3 w-3 text-white"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                    </div>
                  ) : (
                    <div className="h-4 w-4 rounded-full bg-red-500 flex items-center justify-center">
                      <svg
                        className="h-3 w-3 text-white"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M6 18L18 6M6 6l12 12"
                        />
                      </svg>
                    </div>
                  )}
                </div>
              )}
          </div>
          {/* Validation message */}
          {formData.username &&
            formData.username !== userProfile?.username &&
            usernameValidation.message && (
              <p
                className={`text-sm mt-1 ${
                  usernameValidation.isValid ? "text-green-600" : "text-red-600"
                }`}
              >
                {usernameValidation.message}
              </p>
            )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="fullname" className="text-gray-700 font-medium">
            Nama Lengkap
          </Label>
          <div className="relative">
            <User className="absolute left-4 top-4 h-5 w-5 text-gray-400" />
            <Input
              id="fullname"
              name="fullname"
              type="text"
              value={formData.fullname}
              onChange={handleInputChange}
              className="pl-12 h-12 border-2 border-gray-200 focus:border-blue-500 rounded-xl"
              required
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="organization" className="text-gray-700 font-medium">
            Organisasi/Institusi
          </Label>
          <div className="relative">
            <School className="absolute left-4 top-4 h-5 w-5 text-gray-400" />
            <Input
              id="organization"
              name="organization"
              type="text"
              value={formData.organization}
              onChange={handleInputChange}
              className="pl-12 h-12 border-2 border-gray-200 focus:border-blue-500 rounded-xl"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="phone" className="text-gray-700 font-medium">
            No. Telepon
          </Label>
          <div className="relative">
            <Phone className="absolute left-4 top-4 h-5 w-5 text-gray-400" />
            <Input
              id="phone"
              name="phone"
              type="tel"
              value={formData.phone}
              onChange={handleInputChange}
              className="pl-12 h-12 border-2 border-gray-200 focus:border-blue-500 rounded-xl"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="birthdate" className="text-gray-700 font-medium">
            Tanggal Lahir
          </Label>
          <div className="relative">
            <Gift className="absolute left-4 top-4 h-5 w-5 text-gray-400" />
            <Input
              id="birthdate"
              name="birthdate"
              type="date"
              value={formData.birthdate}
              onChange={handleInputChange}
              className="pl-12 h-12 border-2 border-gray-200 focus:border-blue-500 rounded-xl"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="country" className="text-gray-700 font-medium">
            Negara
          </Label>
          <div className="relative">
            <Select
              value={formData.country}
              onValueChange={(value) => handleSelectChange("country", value)}
            >
              <SelectTrigger className="h-12 border-2 border-gray-200 focus:border-blue-500 rounded-xl">
                <SelectValue>
                  {formData.country && formData.country !== "none" ? (
                    <span className="flex items-center">
                      <span
                        className={`fi fi-${
                          countries.find((c) => c.value === formData.country)
                            ?.code
                        } mr-3`}
                      ></span>
                      {
                        countries.find((c) => c.value === formData.country)
                          ?.label
                      }
                    </span>
                  ) : (
                    "Pilih Negara"
                  )}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {countries.map((country) => (
                  <SelectItem key={country.value} value={country.value}>
                    {country.code ? (
                      <span className="flex items-center">
                        <span className={`fi fi-${country.code} mr-3`}></span>
                        {country.label}
                      </span>
                    ) : (
                      <span>{country.label}</span>
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Language Selector */}
        <div className="space-y-2">
          <Label htmlFor="language" className="text-gray-700 font-medium">
            Bahasa
          </Label>
          <div className="relative">
            <Select
              value={formData.language}
              onValueChange={(value) => handleSelectChange("language", value)}
            >
              <SelectTrigger className="h-12 border-2 border-gray-200 focus:border-blue-500 rounded-xl">
                <SelectValue>
                  <div className="flex items-center">
                    <span
                      className={`fi fi-${
                        formData.language === "en" ? "us" : "id"
                      } mr-3`}
                      style={{ fontSize: "1.2em" }}
                    />
                    {formData.language === "en"
                      ? "English"
                      : "Bahasa Indonesia"}
                  </div>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="id">
                  <div className="flex items-center">
                    <span
                      className="fi fi-id mr-3"
                      style={{ fontSize: "1.2em" }}
                    />
                    Bahasa Indonesia
                  </div>
                </SelectItem>
                <SelectItem value="en">
                  <div className="flex items-center">
                    <span
                      className="fi fi-us mr-3"
                      style={{ fontSize: "1.2em" }}
                    />
                    English
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          <p className="text-xs text-gray-500">
            Pilih bahasa yang akan digunakan dalam aplikasi
          </p>
        </div>
      </div>

      {/* Add address field to form */}
      <div className="space-y-2">
        <Label htmlFor="address" className="text-gray-700 font-medium">
          Alamat
        </Label>
        <div className="relative">
          <MapPin className="absolute left-4 top-4 h-5 w-5 text-gray-400" />
          <Input
            id="addressSearch"
            name="addressSearch"
            type="text"
            placeholder="Cari alamat..."
            value={addressSearch}
            onChange={(e) => setAddressSearch(e.target.value)}
            className="pl-12 h-12 border-2 border-gray-200 focus:border-blue-500 rounded-xl w-full"
          />
          {searchingAddress && (
            <div className="absolute right-4 top-4">
              <Loader2 className="h-5 w-5 text-gray-400 animate-spin" />
            </div>
          )}

          {showAddressResults && addressResults.length > 0 && (
            <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-md shadow-lg max-h-60 overflow-auto">
              {addressResults.map((result, index) => (
                <div
                  key={index}
                  className="p-2 hover:bg-gray-100 cursor-pointer text-sm"
                  onClick={() =>
                    selectAddress(result.formatted, result.lat, result.lng)
                  }
                >
                  {result.formatted}
                </div>
              ))}
            </div>
          )}
        </div>
        <p className="text-xs text-gray-500">
          Ketik minimal 3 karakter untuk mencari alamat
        </p>
      </div>

      {showMapPreview && userProfile?.latitude && userProfile?.longitude && (
        <div className="z-0 relative">
          <h3 className="text-sm font-medium text-gray-700 mb-2">
            Preview Lokasi
          </h3>
          <div className="relative z-0">
            <DynamicLocationMap
              latitude={Number(userProfile.latitude)}
              longitude={Number(userProfile.longitude)}
              address={formData.address}
              height="200px"
              zoom={14}
            />
          </div>
        </div>
      )}

      {/* Save Button */}
      <div className="pt-4 border-t border-gray-200">
        <div className="flex space-x-3">
          <Button
            variant="outline"
            onClick={() => {
              setEditModalOpen(false);
              // Reset form data to original values
              if (userProfile) {
                setFormData({
                  username: userProfile.username || "",
                  fullname: userProfile.fullname || "",
                  country: userProfile.country || "none",
                  organization: userProfile.organization || "",
                  phone: userProfile.phone || "",
                  birthdate: userProfile.birthdate || "",
                  address: userProfile.address || "",
                  language: userProfile.language || "en",
                  isProfilePublic: userProfile.is_profile_public ?? true,
                  latitude: userProfile.latitude || null,
                  longitude: userProfile.longitude || null,
                });
                setAddressSearch(userProfile.address || "");
              }
            }}
            className="flex-1 h-12 border-2 border-gray-200 hover:border-gray-300 rounded-xl"
            disabled={saving}
          >
            Batal
          </Button>
          <Button
            onClick={async () => {
              await handleSaveProfile();
              setEditModalOpen(false);
            }}
            className="flex-1 h-12 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-semibold rounded-xl shadow-lg hover:shadow-xl transition-all duration-300"
            disabled={
              saving ||
              (formData.username !== userProfile?.username &&
                !usernameValidation.isValid) ||
              usernameValidation.isChecking
            }
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Menyimpan...
              </>
            ) : (
              <>
                <Save className="w-4 h-4 mr-2" />
                Simpan
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <DashboardLayout>
      {renderProfileContent()}

      {/* Avatar Crop Modal */}
      <Dialog open={avatarCropModalOpen} onOpenChange={setAvatarCropModalOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              Crop Foto Profile
            </DialogTitle>
            <DialogDescription className="text-gray-600">
              Sesuaikan posisi foto profile Anda. Foto akan otomatis menjadi lingkaran.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {!selectedFile ? (
              <div className="text-center py-8">
                <p className="text-gray-500">Tidak ada file yang dipilih</p>
              </div>
            ) : !croppedImage ? (
              <ImageCrop
                aspect={1}
                circularCrop
                file={selectedFile}
                maxImageSize={1024 * 1024} // 1MB
                onCrop={(url, file) => {
                  handleCroppedImageUpload(url, file);
                }}
              >
                <ImageCropContent className="max-w-full mb-4" />
                <div className="flex items-center justify-center gap-3">
                  <ImageCropApply className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg">
                    {uploadingImage ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4 mr-2" />
                        Gunakan Foto Ini
                      </>
                    )}
                  </ImageCropApply>
                  <ImageCropReset className="border-2 border-gray-300 hover:border-gray-400" />
                  <Button
                    onClick={handleResetCrop}
                    size="icon"
                    type="button"
                    variant="ghost"
                    className="hover:bg-red-50 hover:text-red-600"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </ImageCrop>
            ) : (
              <div className="text-center py-8">
                <Loader2 className="w-12 h-12 animate-spin text-blue-600 mx-auto mb-4" />
                <p className="text-gray-600">Mengupload foto...</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
