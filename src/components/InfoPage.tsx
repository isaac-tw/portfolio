import { useEffect, useMemo, useRef, useState, type FormEvent, type MutableRefObject } from 'react';
import { useParams, type LoaderFunctionArgs } from 'react-router';
import { useScrollDirection } from 'react-use-scroll-direction';
import { isBrowser } from 'react-device-detect';
import { Gallery, Item } from 'react-photoswipe-gallery';

import DetailSection from './DetailSection';
import ProtectedProjectAccess, { type AccessState } from './ProtectedProjectAccess';
import projects from '../data/projects';
import { protectedPreviews } from '../data/protectedPreviews';
import { getWidthAndHeight } from '../utils/utils';
import { grantProtectedAccess, hasProtectedAccess, loadProtectedDetails } from '../utils/contentService';
import { type Item as ProjectItem, type Project } from '../interfaces';

const contentServiceOrigin = typeof import.meta.env.VITE_CONTENT_SERVICE_ORIGIN === 'string'
  ? import.meta.env.VITE_CONTENT_SERVICE_ORIGIN
  : '';

const availableProjects: Record<string, Project> = {
  ...projects,
  ...protectedPreviews
};

export async function loader({ params }: LoaderFunctionArgs): Promise<null> {
  if (!params.projectId || !Object.hasOwn(availableProjects, params.projectId)) {
    throw new Response('', { status: 404, statusText: 'Not Found' });
  }

  return null;
}

export default function InfoPage() {
  const { projectId } = useParams();
  const isProtected = Object.hasOwn(protectedPreviews, projectId ?? '');
  const [privateDetails, setPrivateDetails] = useState<{ id: string; details: ProjectItem[][] } | null>(null);
  const [accessState, setAccessState] = useState<AccessState | 'ready'>('checking');
  const [password, setPassword] = useState('');
  const [accessError, setAccessError] = useState('');

  useEffect(() => {
    if (!isProtected || !contentServiceOrigin || !projectId) return;
    let active = true;
    setAccessState('checking');
    setPrivateDetails(null);
    setAccessError('');

    void (async() => {
      try {
        if (!await hasProtectedAccess(contentServiceOrigin)) {
          if (active) setAccessState('locked');
          return;
        }
        if (active) setAccessState('loading');
        const details = await loadProtectedDetails(contentServiceOrigin, projectId);
        if (active) {
          if (details) {
            setPrivateDetails({ id: projectId, details });
            setAccessState('ready');
          } else {
            setAccessState('locked');
          }
        }
      } catch {
        if (active) setAccessState('unavailable');
      }
    })();

    return () => { active = false; };
  }, [isProtected, projectId]);

  async function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectId || accessState === 'submitting') return;
    setAccessState('submitting');
    setAccessError('');

    try {
      if (!await grantProtectedAccess(contentServiceOrigin, password)) {
        setAccessError('Incorrect password. Please try again.');
        setAccessState('locked');
        return;
      }
      setPassword('');
      setAccessState('loading');
      const details = await loadProtectedDetails(contentServiceOrigin, projectId);
      if (!details) {
        setAccessError('Access could not be saved. Please try again.');
        setAccessState('locked');
        return;
      }
      setPrivateDetails({ id: projectId, details });
      setAccessState('ready');
    } catch {
      setAccessState('unavailable');
    }
  }

  const project = projectId && privateDetails?.id === projectId
    ? { ...availableProjects[projectId], details: privateDetails.details }
    : availableProjects[projectId ?? ''];
  const {
    id,
    year,
    duration,
    note,
    details
  } = project;
  const assetBaseUrl = isProtected && privateDetails?.id === projectId
    ? new URL(`/api/content/projects/${id}/`, contentServiceOrigin).href
    : undefined;
  const infoPageRef = useRef<HTMLHeadingElement>(null);
  const infoPageCapRef = useRef<HTMLHeadingElement>(null);
  const clientWidth = document.body.clientWidth;
  const { height: coverHeight, width: coverWidth } = getWidthAndHeight(clientWidth, '16x9');
  const { isScrollingDown } = useScrollDirection();

  const innerHeight = window.innerHeight;
  const infoPageOffsetTop = infoPageRef.current?.offsetTop ?? 0;
  const infoPageCapOffsetHeight = infoPageCapRef.current?.offsetHeight ?? 0;

  const coverStyle = useMemo(
    () =>
      innerHeight < infoPageOffsetTop + coverHeight + infoPageCapOffsetHeight
        ? {
          // 0.5 = innerHeight - 0.5 * innerHeight: make sure the caption shows till half of the innerHeight
          top: 0.5 * innerHeight - (coverHeight + infoPageCapOffsetHeight)
        }
        : {},
    [innerHeight, infoPageOffsetTop, coverHeight, infoPageCapOffsetHeight]
  );

  const infoPageCover = useMemo(() => {
    const frontImgSrc = new URL(`../assets/${id}/covers/${id}_cover-01_IsaacHuang.webp`, import.meta.url).href;
    let backImgSrc = new URL(`../assets/${id}/covers/${id}_cover-02_IsaacHuang.webp`, import.meta.url).href;

    if (backImgSrc.includes('undefined')) backImgSrc = frontImgSrc;

    return (
      <div className='info-page__cover' style={coverStyle}>
        <Gallery>
          <Item
            alt={`${id}_cover-front`}
            // For browsers, users see the back image when clicking on the area because of the hover effect (opacity: 0)
            // On the other hand, users see the front image on mobiles. So the srcs need to be adjusted here.
            original={isBrowser ? backImgSrc : frontImgSrc}
            thumbnail={isBrowser ? backImgSrc : frontImgSrc}
            width={coverWidth}
            height={coverHeight}
          >
            {({ ref, open }) => (
              <img
                className='hoverable-img--front'
                alt={`${id}_cover-front`}
                src={frontImgSrc}
                ref={ref as MutableRefObject<HTMLImageElement>}
                onClick={open}
                onKeyDown={(e: React.KeyboardEvent<HTMLImageElement>) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    open(e as unknown as React.MouseEvent<HTMLImageElement>);
                  }
                }}
                role="button"
                tabIndex={0}
              />
            )}
          </Item>
          <Item
            alt={`${id}_cover-back`}
            original={isBrowser ? frontImgSrc : backImgSrc}
            thumbnail={isBrowser ? frontImgSrc : backImgSrc}
            width={coverWidth}
            height={coverHeight}
          >
            {({ ref }) => (
              <img
                className='hoverable-img'
                alt={`${id}_cover-back`}
                src={backImgSrc}
                ref={ref as MutableRefObject<HTMLImageElement>}
              />
            )}
          </Item>
        </Gallery>
        <div className='info-page__caption rfs-main' ref={infoPageCapRef}>
          {year}
          {duration && <span> / {duration}</span>}
          {note && <div className='info-page__caption--note rfs-cap'>{note}</div>}
        </div>
      </div>
    );
  }, [id, coverStyle, note, year, duration, coverHeight, coverWidth]);

  return (
    <div className='info-page' ref={infoPageRef}>
      {infoPageCover}
      <div className='info-page__content'>
        {isProtected && contentServiceOrigin && accessState !== 'ready' ? (
          <ProtectedProjectAccess
            state={accessState}
            password={password}
            error={accessError}
            onPasswordChange={setPassword}
            onSubmit={submitPassword}
          />
        ) : details.map((detail, detailIndex) => (
          <DetailSection
            assetBaseUrl={assetBaseUrl}
            clientWidth={clientWidth}
            detail={detail}
            id={id}
            isScrollingDown={isScrollingDown}
            key={`detail-${detailIndex}-${detail.map(d => d.format).join('-')}`}
          />
        ))}
      </div>
    </div>
  );
}
