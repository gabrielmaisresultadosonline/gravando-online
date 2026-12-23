-- Vídeos curtos do carrossel da página inicial (mudos, lado a lado).
ALTER TABLE videos ADD COLUMN in_carousel boolean NOT NULL DEFAULT false;
CREATE INDEX idx_videos_carousel ON videos(in_carousel) WHERE in_carousel;
