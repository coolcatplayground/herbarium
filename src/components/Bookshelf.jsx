import { Link } from "react-router-dom";

const painted = (path) => `${import.meta.env.BASE_URL}${path}`;

function Wood({ around }) {
  return <span className={`wood wood--${around}`} aria-hidden="true" style={{ borderImageSource: `url(${painted("library/shelf.webp")})` }} />;
}

// The papers of the Reading Room, standing by case in one long bookcase. On a
// narrower window it becomes four, and on a phone the books lie down in piles, so
// that their titles can be read without turning the head.
//
// `out` is the paper being read: its place on the shelf stays empty meanwhile.
export default function Bookshelf({ shelves, out, onOpen }) {
  return (
    <div className="library">
      <div className="bookcase">
        <Wood around="bookcase" />
        {shelves.map((shelf) => (
          <section key={shelf.key} className="bay" aria-labelledby={`shelf-${shelf.key}`}>
            <Wood around="bay" />
            <ul className="bay__books">
              {shelf.books.map(({ paper, title, spine }) => (
                <li
                  key={paper.id}
                  className="book"
                  data-out={paper.id === out || undefined}
                  style={{ "--w": spine.width, "--h": spine.height, "--from": `${spine.label[0]}%`, "--long": `${spine.label[1]}%` }}
                >
                  <button type="button" id={`paper-${paper.id}`} onClick={(e) => onOpen(paper.id, e.currentTarget)}>
                    <img src={painted(spine.src)} alt="" />
                    <span className="book__label">
                      <span className="book__title">{title}</span>
                      <span className="book__year mono">{paper.year}</span>
                    </span>
                    <span className="book__card">
                      <strong>{paper.title}</strong>
                      <span className="mono">{paper.authors}</span>
                    </span>
                  </button>
                </li>
              ))}
              <li className="bay__stand" data-stand={shelf.key} aria-hidden="true">
                <img src={painted(shelf.stand)} alt="" />
              </li>
            </ul>
            <h3 className="brass bay__plate" id={`shelf-${shelf.key}`}>
              {shelf.number ? (
                <Link to={`/grafting-bench?case=${shelf.key}`}>
                  <span className="mono">Case {shelf.number}</span> {shelf.label}
                </Link>
              ) : (
                shelf.label
              )}
            </h3>
          </section>
        ))}
      </div>
    </div>
  );
}
