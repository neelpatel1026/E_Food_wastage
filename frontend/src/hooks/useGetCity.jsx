import axios from "axios";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { setCurrentAddress, setCurrentCity, setCurrentState } from "../redux/userSlice";
import { setAddress, setLocation } from "../redux/mapSlice";

function useGetCity() {
  const dispatch = useDispatch();
  const { userData } = useSelector((state) => state.user);
  const apiKey = import.meta.env.VITE_GEOAPIKEY;

  useEffect(() => {
    if (!userData) return;
    if (!navigator.geolocation || !apiKey) return;

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const latitude = position.coords.latitude;
          const longitude = position.coords.longitude;
          dispatch(setLocation({ lat: latitude, lon: longitude }));
          const result = await axios.get(
            `https://api.geoapify.com/v1/geocode/reverse?lat=${latitude}&lon=${longitude}&format=json&apiKey=${apiKey}`
          );
          const first = result?.data?.results?.[0];
          if (!first) return;
          const city = first.city || first.county;
          if (city) dispatch(setCurrentCity(city));
          if (first.state) dispatch(setCurrentState(first.state));
          const addr = first.address_line2 || first.address_line1;
          if (addr) {
            dispatch(setCurrentAddress(addr));
            dispatch(setAddress(addr));
          }
        } catch (err) {
          console.warn("Reverse geocoding skipped:", err?.message || err);
        }
      },
      (err) => console.warn("Geolocation skipped:", err?.message || err)
    );
  }, [userData, apiKey, dispatch]);
}

export default useGetCity;
