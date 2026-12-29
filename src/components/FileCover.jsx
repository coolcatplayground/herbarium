import { COVER_WIDTHS } from "../data/caseCloths";
import Picture from "./Picture";

const painted = (path) => `${import.meta.env.BASE_URL}${path}`;
const papers = (n) => (n === 1 ? "1 paper" : `${n} papers`);

// The front of a case file: one painting in the file's own cloth, with the case's
// plant in its window and its name on the label.
export default function FileCover({ file, sizes }) {
  const cloth = painted(`library/files/${file.cloth.name}/cover`), plant = painted(file.plant);
  return (
    <span className="cover">
      <Picture className="cover__cloth" src={`${cloth}.webp`} light={COVER_WIDTHS.map((w) => `${cloth}-${w}.avif ${w}w`).join(", ")} sizes={sizes} alt="" />
      <span className="cover__window">
        <Picture src={plant} light={file.specimen && plant.replace(".webp", ".avif")} alt="" />
      </span>
      <span className="cover__label" style={{ borderImageSource: `url(${painted("library/files/label.webp")})` }}>
        {file.number && <span className="cover__small mono">Case {file.number}</span>}
        <span className="cover__title">{file.label}</span>
        <span className="cover__small cover__count mono">{papers(file.books.length)}</span>
      </span>
    </span>
  );
}
