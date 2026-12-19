import Review from "../models/review.model.js";
import Shop from "../models/shop.model.js";
import { logActivity } from "../utils/activityLogger.js";
import { createNotification } from "../utils/notify.js";

export const createShopReview = async (req, res) => {
  try {
    const { shopId, rating, comment = "" } = req.body;
    const numRating = Number(rating);

    if (!shopId || Number.isNaN(numRating) || numRating < 1 || numRating > 5) {
      return res.status(400).json({ message: "Valid shopId and rating (1–5) are required." });
    }

    const shop = await Shop.findById(shopId);
    if (!shop) {
      return res.status(404).json({ message: "Restaurant not found." });
    }

    // One updatable review per user per restaurant
    let review = await Review.findOne({ user: req.userId, shop: shopId, item: null });
    if (review) {
      review.rating = numRating;
      review.comment = String(comment).trim();
      await review.save();
    } else {
      review = await Review.create({
        user: req.userId,
        shop: shopId,
        item: null,
        rating: numRating,
        comment: String(comment).trim(),
      });
    }

    // Recalculate shop average rating accurately
    const allReviews = await Review.find({ shop: shopId, item: null }).select("rating").lean();
    const count = allReviews.length;
    const avg = count > 0 ? allReviews.reduce((s, r) => s + r.rating, 0) / count : 0;
    shop.rating = { average: Number(avg.toFixed(2)), count };
    await shop.save();

    await review.populate("user", "fullName");

    logActivity(req, {
      activityType: "Shops",
      action: "Restaurant Reviewed",
      targetEntity: "Shop",
      entityId: shop._id,
      description: `Customer rated "${shop.name}" ${numRating}/5 stars`,
      status: "info",
    });

    createNotification({
      userId: shop.owner,
      title: "New Restaurant Review",
      message: `Someone rated ${shop.name} ${numRating}/5 stars.`,
      type: "review",
      link: "/owner",
      io: req.app.get("io"),
    });

    return res.status(201).json({ review, shopRating: shop.rating });
  } catch (error) {
    return res.status(500).json({ message: `Failed to submit review: ${error.message}` });
  }
};

export const getShopReviews = async (req, res) => {
  try {
    const { shopId } = req.params;
    const reviews = await Review.find({ shop: shopId, item: null })
      .populate("user", "fullName")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return res.status(200).json(reviews);
  } catch (error) {
    return res.status(500).json({ message: `Failed to load reviews: ${error.message}` });
  }
};
