import { setFavorite } from "@/lib/actions";
import { Skull } from "./skull";

export function FavoriteButton({ id, title, favorite }: { id: string; title: string; favorite: boolean }) {
  return (
    <form action={setFavorite.bind(null, id, !favorite)}>
      <button className="favorite" aria-pressed={favorite} aria-label={`Favorite ${title}`}>
        <Skull />
      </button>
    </form>
  );
}
