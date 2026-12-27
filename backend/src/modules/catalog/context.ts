export interface CityContext {
  city: string;
  mealSlot: 'breakfast' | 'lunch' | 'snacks' | 'dinner' | 'late-night';
  greeting: string;
  tempC: number | null;
  weatherLabel: string;
  icon: 'sun' | 'cloud' | 'rain' | 'moon' | 'coffee';
  headline: string;
  subline: string;
  prompts: string[];
}

const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
  Pune: { lat: 18.5204, lng: 73.8567 },
};

const WEATHER_TTL_MS = 15 * 60 * 1000;
const weatherCache = new Map<string, { tempC: number; code: number; expiresAt: number }>();

function currentIstHour(): number {
  const parts = new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    hour12: false,
    timeZone: 'Asia/Kolkata',
  }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 19);
  return Number.isFinite(h) ? h % 24 : 19;
}

function describeWmoCode(code: number): { label: string; isRain: boolean; isCloudy: boolean } {
  if (code >= 51 && code <= 67) return { label: 'Rainy', isRain: true, isCloudy: true };
  if (code >= 80 && code <= 99) return { label: 'Showers', isRain: true, isCloudy: true };
  if (code >= 1 && code <= 3) return { label: 'Cloudy', isRain: false, isCloudy: true };
  if (code >= 45 && code <= 48) return { label: 'Misty', isRain: false, isCloudy: true };
  return { label: 'Clear', isRain: false, isCloudy: false };
}

async function fetchWeather(city: string): Promise<{ tempC: number; code: number } | null> {
  const cached = weatherCache.get(city);
  if (cached && cached.expiresAt > Date.now()) {
    return { tempC: cached.tempC, code: cached.code };
  }
  const coords = CITY_COORDS[city];
  if (!coords) return null;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lng}&current=temperature_2m,weather_code`;
    const res = await fetch(url, { signal: AbortSignal.timeout(2500) });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      current?: { temperature_2m?: number; weather_code?: number };
    };
    const tempC = data.current?.temperature_2m;
    const code = data.current?.weather_code ?? 0;
    if (typeof tempC !== 'number') return null;
    const entry = { tempC: Math.round(tempC), code, expiresAt: Date.now() + WEATHER_TTL_MS };
    weatherCache.set(city, entry);
    return { tempC: entry.tempC, code: entry.code };
  } catch {
    return null;
  }
}

export async function getCityContext(city: string): Promise<CityContext> {
  const hour = currentIstHour();
  const weather = await fetchWeather(city);
  const wmo = weather ? describeWmoCode(weather.code) : null;

  let mealSlot: CityContext['mealSlot'] = 'dinner';
  let greeting = 'Good evening';
  let icon: CityContext['icon'] = 'moon';
  let headline = 'What are you craving tonight?';
  let prompts = [
    'Spicy dinner under ₹300',
    'Bhai kuch tasty under ₹350 bhej de',
    'Best biryani near me',
    'Light healthy bowl',
  ];

  if (hour >= 5 && hour < 11) {
    mealSlot = 'breakfast';
    greeting = 'Good morning';
    icon = 'coffee';
    headline = 'Start your morning right';
    prompts = [
      'Light breakfast under ₹200',
      'Quick South Indian morning meal',
      'Healthy breakfast bowl',
      'Sweet morning treat under ₹150',
    ];
  } else if (hour >= 11 && hour < 16) {
    mealSlot = 'lunch';
    greeting = 'Good afternoon';
    icon = 'sun';
    headline = 'Ready for a great lunch?';
    prompts = [
      'Quick lunch under ₹300',
      'Something spicy within 30 min',
      'Light Jain lunch',
      'Best rated thali or biryani',
    ];
  } else if (hour >= 16 && hour < 19) {
    mealSlot = 'snacks';
    greeting = 'Good evening';
    icon = 'coffee';
    headline = 'Evening snack time!';
    prompts = [
      'Crispy street food under ₹200',
      'Spicy evening snack fast',
      'Something sweet under ₹150',
      'Bhai evening snack suggest kar',
    ];
  } else if (hour >= 23 || hour < 5) {
    mealSlot = 'late-night';
    greeting = 'Up late?';
    icon = 'moon';
    headline = 'Late-night cravings, sorted';
    prompts = [
      'Quick bite under ₹300',
      'Spicy comfort food fast',
      'Something sweet right now',
      'Best open kitchen near me',
    ];
  }

  let subline = `Pick a mood, type in English or Hinglish, or hit Speak.`;
  let weatherLabel = mealSlot.replace('-', ' ');

  if (weather && wmo) {
    weatherLabel = `${weather.tempC}°C · ${wmo.label}`;
    if (wmo.isRain) {
      icon = 'rain';
      headline = `Rainy in ${city} — craving something warm?`;
      subline = `It's ${weather.tempC}°C & rainy outside. Hot comfort dishes are just a tap away.`;
      prompts = [
        'Hot spicy comfort food under ₹300',
        'Warm street food for rainy weather',
        'Best biryani near me',
        'Bhai baarish mein kuch garma garam',
      ];
    } else if (weather.tempC >= 32) {
      icon = 'sun';
      subline = `It's a warm ${weather.tempC}°C in ${city} — light, fresh bowls or sweet treats hit the spot.`;
    } else if (weather.tempC <= 18) {
      icon = 'cloud';
      subline = `Cool ${weather.tempC}°C in ${city} — perfect for something warm and spicy.`;
    } else {
      icon = wmo.isCloudy ? 'cloud' : icon;
      subline = `${weather.tempC}°C and ${wmo.label.toLowerCase()} in ${city}. Type in English or Hinglish!`;
    }
  }

  return { city, mealSlot, greeting, tempC: weather?.tempC ?? null, weatherLabel, icon, headline, subline, prompts };
}
