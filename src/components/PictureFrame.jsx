// A picture hung in a frame. The frame is a painting itself, cut in nine by the
// stylesheet so that it fits whatever it is put round (see .framed). Its address
// goes in here because a relative url() in the stylesheet resolves against
// /assets/.
export default function PictureFrame({ src, alt }) {
  return (
    <figure className="framed">
      <div className="framed__picture">
        <img src={src} alt={alt} />
      </div>
      <span
        className="framed__moulding"
        aria-hidden="true"
        style={{ borderImageSource: `url(${import.meta.env.BASE_URL}frames/green.webp)` }}
      />
    </figure>
  );
}
