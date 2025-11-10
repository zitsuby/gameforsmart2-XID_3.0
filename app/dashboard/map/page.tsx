"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import "flag-icons/css/flag-icons.min.css";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/contexts/auth-context";
import { useI18n } from "@/hooks/use-i18n";
import { supabase } from "@/lib/supabase";
import { MapPin, User, ArrowLeft, Filter, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import dynamic from "next/dynamic";

// Import flag-icons CSS
import "flag-icons/css/flag-icons.min.css";
import Image from "next/image";

// Dynamically import World Map with no SSR
const WorldMap = dynamic(() => import("@/components/ui/world-map"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-full w-full py-16">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
    </div>
  ),
});

// Data struktur untuk pengguna dengan lokasi
interface UserWithLocation {
  id: string;
  username: string;
  fullname?: string | null;
  avatar_url: string | null;
  country: string | null;
  location?: string | null;
  address?: string | null;
  latitude: number;
  longitude: number;
}

// Function to get popular countries with translations
const getPopularCountries = (t: any) => [
  { value: "all", label: t("map.countries.all"), code: null },
  { value: "id", label: t("map.countries.indonesia"), code: "id" },
  { value: "us", label: t("map.countries.unitedStates"), code: "us" },
  { value: "gb", label: t("map.countries.unitedKingdom"), code: "gb" },
  { value: "ca", label: t("map.countries.canada"), code: "ca" },
  { value: "au", label: t("map.countries.australia"), code: "au" },
  { value: "de", label: t("map.countries.germany"), code: "de" },
  { value: "fr", label: t("map.countries.france"), code: "fr" },
  { value: "jp", label: t("map.countries.japan"), code: "jp" },
  { value: "kr", label: t("map.countries.southKorea"), code: "kr" },
  { value: "cn", label: t("map.countries.china"), code: "cn" },
  { value: "in", label: t("map.countries.india"), code: "in" },
  { value: "br", label: t("map.countries.brazil"), code: "br" },
  { value: "mx", label: t("map.countries.mexico"), code: "mx" },
  { value: "es", label: t("map.countries.spain"), code: "es" },
  { value: "it", label: t("map.countries.italy"), code: "it" },
  { value: "nl", label: t("map.countries.netherlands"), code: "nl" },
  { value: "sg", label: t("map.countries.singapore"), code: "sg" },
  { value: "my", label: t("map.countries.malaysia"), code: "my" },
  { value: "th", label: t("map.countries.thailand"), code: "th" },
  { value: "ph", label: t("map.countries.philippines"), code: "ph" },
  { value: "vn", label: t("map.countries.vietnam"), code: "vn" },
];

export default function MapPage() {
  const { user, loading } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState("");
  const [countryFilter, setCountryFilter] = useState("all");

  const POPULAR_COUNTRIES = getPopularCountries(t);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/auth/login");
      return;
    }
  }, [user, loading, router]);

  return (
    <div className="min-h-screen bg-white">
      {/* Modern Header */}
      <header className="border-b border-gray-100 bg-white/80 backdrop-blur-lg sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            {/* Left: Back Button + Logo */}
            <div className="flex items-center space-x-3">
              {/* Back to Dashboard */}
              <Button
                variant="ghost"
                className="text-gray-600 hover:bg-gray-100 hover:text-gray-900 rounded-xl"
                onClick={() => router.push("/dashboard")}
              >
                <ArrowLeft className="h-4 w-4 md:mr-2" />
                <span className="hidden md:inline">{t("map.backToDashboard")}</span>
              </Button>
              
              {/* Logo */}
              <div className="flex items-center justify-center h-7 md:h-10 w-auto -ml-2 md:ml-0">
                <Image
                  src="/images/gameforsmartlogo.png"
                  alt="GameForSmart Logo"
                  width={128}
                  height={128}
                  className="w-full h-full object-contain"
                />
              </div>
            </div>

            {/* Right: Map Title */}
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg flex items-center justify-center shadow-lg">
                <MapPin className="w-4 h-4 text-white" />
              </div>
              <span className="hidden md:inline text-lg font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                {t("map.title")}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-3">
        <div className="space-y-2">
          {/* Title Section */}

          {/* Search and Filter */}
          <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6 mb-8">
            <div className="flex flex-row gap-3 sm:gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-500" />
                <Input
                  placeholder={t("map.search.placeholder")}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 rounded-xl border-gray-200 focus:border-blue-300 focus:ring-blue-200"
                />
              </div>
              <div className="w-32 sm:w-64">
                <Select
                  value={countryFilter}
                  onValueChange={(value) => setCountryFilter(value)}
                >
                  <SelectTrigger className="flex items-center gap-2 rounded-xl border-gray-200 focus:border-blue-300 focus:ring-blue-200">
                    <Filter className="h-4 w-4" />
                    <SelectValue placeholder={t("map.search.filterCountry")} />
                  </SelectTrigger>
                  <SelectContent className="z-[9999]">
                    {POPULAR_COUNTRIES.map((country) => (
                      <SelectItem key={country.value} value={country.value}>
                        <div className="flex items-center gap-2">
                          {country.code && (
                            <span className={`fi fi-${country.code} rounded-sm`} style={{ fontSize: '1.2em' }}></span>
                          )}
                          <span>{country.label}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* World Map */}
          <div className="w-full">
            <WorldMap
              height="500px"
              maxUsers={200}
              countryFilter={countryFilter}
              searchTerm={searchTerm}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
