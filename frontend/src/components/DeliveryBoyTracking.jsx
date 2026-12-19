import React from "react";
import scooter from "../assets/scooter.png";
import home from "../assets/home.png";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, Marker, Polyline, Popup, TileLayer } from "react-leaflet";

const deliveryBoyIcon = new L.Icon({
  iconUrl: scooter,
  iconSize: [38, 38],
  iconAnchor: [19, 38],
});
const customerIcon = new L.Icon({
  iconUrl: home,
  iconSize: [38, 38],
  iconAnchor: [19, 38],
});

function DeliveryBoyTracking({ data }) {
  const deliveryBoyLat = data?.deliveryBoyLocation?.lat;
  const deliveryBoyLon = data?.deliveryBoyLocation?.lon;
  const customerLat = data?.customerLocation?.lat;
  const customerLon = data?.customerLocation?.lon;

  const hasDeliveryCoords = deliveryBoyLat != null && deliveryBoyLon != null;
  const hasCustomerCoords = customerLat != null && customerLon != null;

  if (!hasDeliveryCoords && !hasCustomerCoords) {
    return (
      <div className="w-full h-64 sm:h-80 mt-3 rounded-xl border border-gray-200 bg-gray-50 flex items-center justify-center text-xs text-gray-500 font-semibold">
        Waiting for live GPS coordinates...
      </div>
    );
  }

  const center = hasDeliveryCoords
    ? [deliveryBoyLat, deliveryBoyLon]
    : [customerLat, customerLon];

  const path =
    hasDeliveryCoords && hasCustomerCoords
      ? [
          [deliveryBoyLat, deliveryBoyLon],
          [customerLat, customerLon],
        ]
      : [];

  return (
    <div className="w-full h-64 sm:h-80 md:h-96 mt-3 rounded-xl overflow-hidden shadow-sm border border-gray-200">
      <MapContainer className="w-full h-full" center={center} zoom={15}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {hasDeliveryCoords && (
          <Marker position={[deliveryBoyLat, deliveryBoyLon]} icon={deliveryBoyIcon}>
            <Popup>Delivery Partner</Popup>
          </Marker>
        )}
        {hasCustomerCoords && (
          <Marker position={[customerLat, customerLon]} icon={customerIcon}>
            <Popup>Customer Delivery Location</Popup>
          </Marker>
        )}
        {path.length === 2 && <Polyline positions={path} color="#F97316" weight={4} />}
      </MapContainer>
    </div>
  );
}

export default DeliveryBoyTracking;
