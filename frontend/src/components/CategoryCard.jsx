import React from "react";

function CategoryCard({ name, image, onClick, active = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-28 h-28 sm:w-36 sm:h-36 md:w-44 md:h-44 rounded-2xl border-2 shrink-0 overflow-hidden bg-white shadow-sm hover:shadow-md transition-all relative cursor-pointer group ${
        active ? "border-orange-500 ring-2 ring-orange-200" : "border-gray-200 hover:border-orange-400"
      }`}
    >
      <img
        src={image}
        alt={name}
        className="w-full h-full object-cover transform group-hover:scale-110 transition-transform duration-300"
      />
      <div className="absolute bottom-0 inset-x-0 bg-white/90 px-2.5 py-1.5 text-center text-xs sm:text-sm font-bold text-gray-800 backdrop-blur-xs truncate">
        {name}
      </div>
    </button>
  );
}

export default CategoryCard;
