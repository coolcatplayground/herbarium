import WrongTurn from "../components/WrongTurn";
import useDocumentTitle from "../hooks/useDocumentTitle";

export default function NotFound() {
  useDocumentTitle("No Such Room");
  return (
    <WrongTurn heading="There is no room here">
      The address you followed doesn&rsquo;t lead anywhere in the herbarium. Nothing is lost. It may
      have been mistyped, or copied without its end.
    </WrongTurn>
  );
}
