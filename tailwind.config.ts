import type { Config } from "tailwindcss";

// all in fixtures is set to tailwind v3 as interims solutions

const config: Config = {
    darkMode: ["class"],
    content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./contexts/**/*.{js,ts,jsx,tsx,mdx}",
    "./hooks/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
    "*.{js,ts,jsx,tsx,mdx}"
  ],
  // Safelist critical classes that are dynamically generated
  safelist: [
    'sr-only',
    'sr-only:focus',
    'dark',
  ],
  theme: {
  	extend: {
  		colors: {
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: 'var(--geist-secondary)',
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))'
  			},
  			sidebar: {
  				DEFAULT: 'hsl(var(--sidebar-background))',
  				foreground: 'hsl(var(--sidebar-foreground))',
  				primary: 'hsl(var(--sidebar-primary))',
  				'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
  				accent: 'hsl(var(--sidebar-accent))',
  				'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
  				border: 'hsl(var(--sidebar-border))',
  				ring: 'hsl(var(--sidebar-ring))'
  			},
  			'blue-100': 'var(--ds-blue-100)',
  			'blue-700': 'var(--ds-blue-700)',
  			'blue-1000': 'var(--ds-blue-1000)',
  			'red-100': 'var(--ds-red-100)',
  			'red-600': 'var(--ds-red-600)',
  			'red-1000': 'var(--ds-red-1000)',
  			'amber-100': 'var(--ds-amber-100)',
  			'amber-700': 'var(--ds-amber-700)',
  			'amber-1000': 'var(--ds-amber-1000)',
  			'green-100': 'var(--ds-green-100)',
  			'green-700': 'var(--ds-green-700)',
  			'green-1000': 'var(--ds-green-1000)',
  			'teal-100': 'var(--ds-teal-100)',
  			'teal-700': 'var(--ds-teal-700)',
  			'teal-1000': 'var(--ds-teal-1000)',
  			'purple-100': 'var(--ds-purple-100)',
  			'purple-700': 'var(--ds-purple-700)',
  			'purple-1000': 'var(--ds-purple-1000)',
  			'pink-100': 'var(--ds-pink-100)',
  			'pink-700': 'var(--ds-pink-700)',
  			'pink-1000': 'var(--ds-pink-1000)',
  			'gray-100': 'var(--ds-gray-100)',
  			'gray-200': 'var(--ds-gray-200)',
  			'gray-700': 'var(--ds-gray-700)',
  			'gray-900': 'var(--ds-gray-900)',
  			'gray-1000': 'var(--ds-gray-1000)',
  			'gray-alpha-400': 'var(--ds-gray-alpha-400)',
  			'background-100': 'var(--ds-background-100)',
  			'background-200': 'var(--ds-background-200)',
  			success: 'var(--geist-success)',
  			'accents-1': 'var(--accents-1)',
  			'accents-2': 'var(--accents-2)'
  		},
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
  		animationDelay: {
  			'2000': '2s',
  			'4000': '4s',
  			'6000': '6s'
  		},
  		keyframes: {
  			'accordion-down': {
  				from: {
  					height: '0'
  				},
  				to: {
  					height: 'var(--radix-accordion-content-height)'
  				}
  			},
  			'accordion-up': {
  				from: {
  					height: 'var(--radix-accordion-content-height)'
  				},
  				to: {
  					height: '0'
  				}
  			},
  			blob: {
  				'0%': {
  					transform: 'translate(0px, 0px) scale(1)'
  				},
  				'33%': {
  					transform: 'translate(30px, -50px) scale(1.1)'
  				},
  				'66%': {
  					transform: 'translate(-20px, 20px) scale(0.9)'
  				},
  				'100%': {
  					transform: 'translate(0px, 0px) scale(1)'
  				}
  			},
  			shimmer: {
  				'0%': {
  					backgroundPosition: '200% 0'
  				},
  				'100%': {
  					backgroundPosition: '0 0'
  				}
  			},
  			'bounce-once': {
  				'0%, 100%': {
  					transform: 'translateY(0)'
  				},
  				'50%': {
  					transform: 'translateY(-20px)'
  				}
  			},
  			'confetti-fall-slow': {
  				'0%': {
  					transform: 'translateY(-10px) rotate(0deg)',
  					opacity: '1'
  				},
  				'100%': {
  					transform: 'translateY(100vh) rotate(360deg)',
  					opacity: '0'
  				}
  			},
  			'confetti-fall-medium': {
  				'0%': {
  					transform: 'translateY(-10px) rotate(0deg)',
  					opacity: '1'
  				},
  				'100%': {
  					transform: 'translateY(100vh) rotate(720deg)',
  					opacity: '0'
  				}
  			},
  			'confetti-fall-fast': {
  				'0%': {
  					transform: 'translateY(-10px) rotate(0deg)',
  					opacity: '1'
  				},
  				'100%': {
  					transform: 'translateY(100vh) rotate(1080deg)',
  					opacity: '0'
  				}
  			},
  			float: {
  				'0%, 100%': {
  					transform: 'translateY(0px)'
  				},
  				'50%': {
  					transform: 'translateY(-20px)'
  				}
  			}
  		},
  		animation: {
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out',
  			blob: 'blob 7s infinite',
  			shimmer: 'shimmer 2s linear infinite',
  			'bounce-once': 'bounce-once 0.8s ease-in-out',
  			'confetti-fall-slow': 'confetti-fall-slow 7s linear infinite',
  			'confetti-fall-medium': 'confetti-fall-medium 5s linear infinite',
  			'confetti-fall-fast': 'confetti-fall-fast 3s linear infinite',
  			float: 'float 6s ease-in-out infinite'
  		},
  		boxShadow: {
  			toggle: 'var(--ds-toggle-ring)'
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
