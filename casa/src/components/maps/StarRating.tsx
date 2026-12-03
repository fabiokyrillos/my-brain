import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface StarRatingProps {
  value: number;
  onChange?: (value: number) => void;
  readonly?: boolean;
  size?: "sm" | "md";
}

export function StarRating({ value, onChange, readonly, size = "md" }: StarRatingProps) {
  const starSize = size === "sm" ? "h-3.5 w-3.5" : "h-5 w-5";
  const stars = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

  const handleClick = (rating: number) => {
    if (readonly || !onChange) return;
    onChange(value === rating ? 0 : rating);
  };

  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = value >= star;
        const half = !filled && value >= star - 0.5;

        return (
          <div key={star} className="relative">
            {/* Left half click area */}
            {!readonly && (
              <>
                <button
                  type="button"
                  onClick={() => handleClick(star - 0.5)}
                  className="absolute left-0 top-0 w-1/2 h-full z-10 cursor-pointer"
                  aria-label={`${star - 0.5} estrelas`}
                />
                <button
                  type="button"
                  onClick={() => handleClick(star)}
                  className="absolute right-0 top-0 w-1/2 h-full z-10 cursor-pointer"
                  aria-label={`${star} estrelas`}
                />
              </>
            )}
            <div className="relative">
              {/* Background star */}
              <Star className={cn(starSize, "text-muted-foreground/30")} />
              {/* Filled overlay */}
              {(filled || half) && (
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ width: filled ? "100%" : "50%" }}
                >
                  <Star className={cn(starSize, "text-yellow-500 fill-yellow-500")} />
                </div>
              )}
            </div>
          </div>
        );
      })}
      {value > 0 && (
        <span className="text-xs text-muted-foreground ml-1">{value.toFixed(1)}</span>
      )}
    </div>
  );
}
