import { useCardSwap } from "./hero/useCardSwap";
import { IconSlot } from "./shared/IconSlot";

export interface HeroCardView {
  readonly caption: string;
  readonly title: string;
  /** Pre-rendered badge icon SVG. */
  readonly iconHtml: string;
  /** Tint name; the colours are CSS (`.hero-card__badge[data-tint]`). */
  readonly tint: string;
}

interface HeroCardsProps {
  readonly cards: readonly HeroCardView[];
  readonly swapMs: number;
  readonly previousLabel: string;
  readonly nextLabel: string;
  readonly previousIconHtml: string;
  readonly nextIconHtml: string;
}

interface ArrowButtonProps {
  readonly label: string;
  readonly iconHtml: string;
  readonly onPress: () => void;
}

function ArrowButton({ label, iconHtml, onPress }: ArrowButtonProps) {
  return (
    <button
      type="button"
      className="hero-card__arrow"
      aria-label={label}
      onClick={(event) => {
        event.stopPropagation();
        onPress();
      }}
    >
      <IconSlot markup={iconHtml} />
    </button>
  );
}

/** Hero "Now" card carousel. */
export default function HeroCards({
  cards,
  swapMs,
  previousLabel,
  nextLabel,
  previousIconHtml,
  nextIconHtml,
}: HeroCardsProps) {
  const { index, swapRef, badgeIconRef, step } = useCardSwap(cards.length, swapMs);
  const active = cards[index];
  if (!active) return null;

  return (
    <div
      className="hero-card beam sheen"
      data-reveal="stack"
      data-delay="400"
      onClick={() => {
        step(1);
      }}
    >
      <div className="hero-card__inner">
        <div className="hero-card__badge" data-tint={active.tint}>
          <span
            ref={badgeIconRef}
            className="hero-card__badge-icon"
            aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: active.iconHtml }}
          />
        </div>
        <div className="hero-card__body">
          <div ref={swapRef} className="hero-card__swap">
            <div className="hero-card__caption">{active.caption}</div>
            <div className="hero-card__title">{active.title}</div>
          </div>
          <div className="hero-card__footer">
            <div className="hero-card__dots">
              {cards.map((card, cardIndex) => (
                <span
                  key={card.title}
                  className={cardIndex === index ? "hero-card__dot is-active" : "hero-card__dot"}
                />
              ))}
            </div>
            <div className="hero-card__nav">
              <ArrowButton
                label={previousLabel}
                iconHtml={previousIconHtml}
                onPress={() => {
                  step(-1);
                }}
              />
              <ArrowButton
                label={nextLabel}
                iconHtml={nextIconHtml}
                onPress={() => {
                  step(1);
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
