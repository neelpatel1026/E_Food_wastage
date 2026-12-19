import React from "react";
import { MdDelete, MdStar } from "react-icons/md";

function ReviewsTab({ reviewsData, onDeleteReview }) {
  return (
    <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-xs">
      <div className="p-5 border-b border-gray-200">
        <h3 className="text-sm font-extrabold text-gray-900">Reviews Moderation ({reviewsData.length})</h3>
        <p className="text-xs text-gray-400 mt-0.5">
          Remove fake, spam, or abusive customer reviews. Restaurant ratings recalculate automatically.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200 text-gray-400 font-bold uppercase tracking-wider">
              <th className="py-3.5 px-5">Customer</th>
              <th className="py-3.5 px-5">Restaurant</th>
              <th className="py-3.5 px-5">Rating</th>
              <th className="py-3.5 px-5">Comment</th>
              <th className="py-3.5 px-5">Date</th>
              <th className="py-3.5 px-5 text-center">Moderation</th>
            </tr>
          </thead>
          <tbody>
            {reviewsData.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-gray-400">
                  No reviews posted yet.
                </td>
              </tr>
            ) : (
              reviewsData.map((r) => (
                <tr key={r._id} className="border-b border-gray-100 hover:bg-gray-50/50 text-gray-700">
                  <td className="py-3.5 px-5">
                    <p className="font-bold text-gray-900">{r.user?.fullName || "Customer"}</p>
                    <p className="text-[10px] text-gray-400">{r.user?.email || ""}</p>
                  </td>
                  <td className="py-3.5 px-5 font-bold text-gray-800">
                    {r.shop?.name || "Shop"}
                    <span className="block text-[10px] text-gray-400 font-normal">{r.shop?.city || ""}</span>
                  </td>
                  <td className="py-3.5 px-5">
                    <span className="inline-flex items-center gap-0.5 bg-emerald-600 text-white text-[10px] font-black px-2 py-0.5 rounded-md">
                      {r.rating} <MdStar size={11} />
                    </span>
                  </td>
                  <td className="py-3.5 px-5 max-w-xs text-gray-600">
                    {r.comment || <span className="italic text-gray-400">No comment</span>}
                  </td>
                  <td className="py-3.5 px-5 text-[10px] text-gray-400 font-bold">
                    {new Date(r.createdAt).toLocaleDateString()}
                  </td>
                  <td className="py-3.5 px-5 text-center">
                    <button
                      onClick={() => onDeleteReview(r._id)}
                      className="inline-flex items-center gap-1 bg-red-50 hover:bg-red-500 text-red-600 hover:text-white border border-red-200 text-[10px] font-bold px-3 py-1.5 rounded-lg cursor-pointer"
                    >
                      <MdDelete size={14} /> Remove
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default ReviewsTab;
