type ProductCardProps = {
  name: string;
  detail: string;
  price: string;
  image: string;
  tone?: string;
};

export function ProductCard({ name, detail, price, image, tone = "#dedbd2" }: ProductCardProps) {
  return (
    <article className="group min-w-0">
      <div
        className="poster-image relative overflow-hidden transition duration-500 group-hover:opacity-90"
        role="img"
        aria-label={name}
        style={{ backgroundImage: `url('${image}')`, backgroundColor: tone }}
      >
        <span className="absolute left-2 top-2 bg-paper/90 px-2 py-1 text-[9px] tracking-[.12em] sm:left-3 sm:top-3 sm:px-2.5">EUROPE PICK</span>
      </div>
      <div className="pt-3 sm:pt-4">
        <p className="truncate text-xs font-medium sm:text-sm">{name}</p>
        <p className="mt-1 truncate text-[10px] text-muted sm:text-xs">{detail}</p>
        <p className="mt-2 text-xs tracking-wide sm:mt-3 sm:text-sm">{price}</p>
      </div>
    </article>
  );
}
