"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export type AppLocation = {
  name: string;
  lat: number;
  lon: number;
};

type LocationStatus =
  | "requesting"
  | "ready"
  | "denied"
  | "unavailable"
  | "error";

type LocationContextValue = {
  location: AppLocation | null;
  status: LocationStatus;
  requestLocation: () => void;
};

const Ctx = createContext<LocationContextValue>({
  location: null,
  status: "requesting",
  requestLocation: () => {},
});

async function reverseGeocode(
  lat: number,
  lon: number,
): Promise<string> {
  try {
    const response = await fetch(
      `/api/reverse-geocode?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`,
    );

    if (!response.ok) {
      return "Current location";
    }

    const data = await response.json();

    return (
      data.name ||
      data.city ||
      data.town ||
      data.village ||
      "Current location"
    );
  } catch {
    return "Current location";
  }
}

export function LocationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [location, setLocation] = useState<AppLocation | null>(null);
  const [status, setStatus] = useState<LocationStatus>("requesting");

  const requestLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setStatus("unavailable");
      return;
    }

    setStatus("requesting");

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;

        const name = await reverseGeocode(lat, lon);

        setLocation({
          name,
          lat,
          lon,
        });

        setStatus("ready");
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setStatus("denied");
        } else {
          setStatus("error");
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 60_000,
        timeout: 15_000,
      },
    );
  }, []);

  useEffect(() => {
  const timer = window.setTimeout(() => {
    void requestLocation();
  }, 0);

  return () => window.clearTimeout(timer);
}, [requestLocation]);

  if (status !== "ready" || !location) {
    return (
      <LocationGate
        status={status}
        onRetry={requestLocation}
      />
    );
  }

  return (
    <Ctx.Provider
      value={{
        location,
        status,
        requestLocation,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

function LocationGate({
  status,
  onRetry,
}: {
  status: LocationStatus;
  onRetry: () => void;
}) {
  const denied = status === "denied";

  return (
    <main className="location-gate">
      <div className="location-gate-card">
        <div className="location-gate-icon">⌖</div>

        <div className="label">AERIS LOCATION ACCESS</div>

        <h1>
          {denied
            ? "Location access is required"
            : "Finding your current location"}
        </h1>

        <p>
          AERIS uses your current location to retrieve the relevant air-quality
          and weather conditions. We do not use a default city when location
          access is unavailable.
        </p>

        {status === "requesting" && (
          <div className="location-status">
            Requesting browser location permission…
          </div>
        )}

        {denied && (
          <div className="location-warning">
            Location permission was denied. Enable Location for this site in
            your browser settings, then click Try again.
          </div>
        )}

        {status === "unavailable" && (
          <div className="location-warning">
            This browser does not provide geolocation.
          </div>
        )}

        {status === "error" && (
          <div className="location-warning">
            We couldn&apos;t determine your location. Please try again.
          </div>
        )}

        <button
          className="btn btn-primary location-retry"
          onClick={onRetry}
        >
          {denied ? "Try again" : "Use my location"}
        </button>

        <p className="location-privacy">
          Location is used to fetch AQI/weather context for this session.
          AERIS does not send your coordinates to the AI model as a
          browser-side secret.
        </p>
      </div>
    </main>
  );
}

export function useAppLocation() {
  return useContext(Ctx);
}