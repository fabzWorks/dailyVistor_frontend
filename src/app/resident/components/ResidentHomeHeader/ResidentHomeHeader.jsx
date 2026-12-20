import './ResidentHomeHeader.css';

export function ResidentHomeHeader({ displayName, displayAddress }) {
  return (
    <div className="resident-home-header-row">
        <div>
          <h1 className="resident-home-header-hello-title">Hello{displayName ? `, ${displayName}` : ''} ☀️</h1>
          <p className="resident-home-header-text">{displayAddress || 'Address not added'}</p>
        </div>
      </div>
  );
}
