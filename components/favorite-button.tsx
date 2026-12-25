import { setFavorite } from "@/lib/actions";
import { Skull } from "./skull";

type Props = { id: string; title: string; favorite: boolean; tile?: boolean };

export function FavoriteButton({ id, title, favorite, tile }: Props) {
  return (
    <form action={setFavorite.bind(null, id, !favorite)}>
      <button className={tile ? "tile favorite" : "favorite"} aria-pressed={favorite} aria-label={`Favorite ${title}`}>
        <Skull />
        {tile && "Favorite"}
      </button>
    </form>
  );
}
