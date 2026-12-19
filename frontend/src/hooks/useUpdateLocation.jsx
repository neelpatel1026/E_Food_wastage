import axios from "axios";
import { useEffect, useRef } from "react";
import { serverUrl } from "../App";
import { useSelector } from "react-redux";

const THROTTLE_MS = 30000;

function useUpdateLocation() {
  const { userData } = useSelector((state) => state.user);
  const lastSentRef = useRef(0);

  useEffect(() => {
    if (!userData) return;
    if (!navigator.geolocation) return;

    const updateLocation = async (lat, lon) => {
      const now = Date.now();
      if (now - lastSentRef.current < THROTTLE_MS) return;
      lastSentRef.current = now;
      try {
        await axios.post(
          `${serverUrl}/api/user/update-location`,
          { lat, lon },
          { withCredentials: true }
        );
      } catch (error) {
        console.log("update location error", error?.message);
      }
    };

    const watchId = navigator.geolocation.watchPosition(
      (pos) => updateLocation(pos.coords.latitude, pos.coords.longitude),
      (error) => console.log("watchPosition error", error?.message),
      { maximumAge: 15000 }
    );

    return () => {
      if (watchId !== undefined) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [userData]);
}

export default useUpdateLocation;
