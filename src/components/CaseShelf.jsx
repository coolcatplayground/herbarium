import FileCover from "./FileCover";

const painted = (path) => `${import.meta.env.BASE_URL}${path}`;
// What stands where there is no file yet.
const PLANTS = ["mushrooms", "bellflower", "cactus", "rose"];
const ACROSS = 4;

// The cases of the Reading Room, side by side in one cabinet: every case is one
// file, and its papers are inside. Four stand in a row, on a phone two. A fifth case
// begins a new row by itself, and small plants keep the places that are still free.
//
// `out` is the file being looked at: its place stays empty meanwhile.
export default function CaseShelf({ files, out, onOpen }) {
  const free = (ACROSS - (files.length % ACROSS)) % ACROSS;
  const place = (i) => ({ "--col": i % ACROSS, "--pair": i % 2 });
  const board = <span className="place__board" style={{ backgroundImage: `url(${painted("library/board.webp")})` }} />;
  return (
    <div className="library">
      <div className="cabinet">
        <span className="wood" aria-hidden="true" style={{ borderImageSource: `url(${painted("library/shelf.webp")})` }} />
        <ul className="cabinet__places">
          {files.map((file, i) => (
            <li key={file.key} className="place" style={place(i)}>
              {board}
              <button type="button" className="file" id={`file-${file.key}`} data-out={file.key === out || undefined} onClick={(e) => onOpen(file.key, e.currentTarget)}>
                <span className="file__inside" aria-hidden="true">
                  <img src={painted(`library/files/${file.cloth.name}/tray-small.webp`)} alt="" loading="lazy" />
                  <span className="file__spines">
                    {file.books.slice(0, 7).map(({ paper, spine }) => (
                      <img key={paper.id} src={painted(spine.src)} alt="" loading="lazy" />
                    ))}
                  </span>
                </span>
                <FileCover file={file} sizes="(max-width: 640px) 38vw, (max-width: 1020px) 42vw, 225px" />
              </button>
            </li>
          ))}
          {Array.from({ length: free }, (_, i) => (
            <li key={i} className="place place--free" data-odd={i === 0 && files.length % 2 === 1 ? undefined : true} style={place(files.length + i)} aria-hidden="true">
              {board}
              <img src={painted(`library/${PLANTS[i]}.webp`)} alt="" />
            </li>
          ))}
        </ul>
        <p className="brass cabinet__plate">Open a case, and its papers come out</p>
      </div>
    </div>
  );
}
