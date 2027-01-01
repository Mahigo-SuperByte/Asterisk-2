import {
  Box,
  Calculator,
  Camera,
  CheckCircle2,
  Clock,
  Compass,
  FolderOpen,
  Gamepad2,
  Music2,
  NotebookPen,
  Package,
  Palette,
  Settings,
  ShoppingBag,
  Sliders,
  Smile,
  Sparkles,
  UserCircle2,
} from 'lucide-react';

export function ChannelIcon({
  name,
  className = 'h-7 w-7',
  strokeWidth = 2,
}: {
  name: string;
  className?: string;
  strokeWidth?: number;
}) {
  switch (name) {
    case 'smile':
      return <Smile className={className} strokeWidth={strokeWidth} />;
    case 'bag':
      return <ShoppingBag className={className} strokeWidth={strokeWidth} />;
    case 'gamepad':
      return <Gamepad2 className={className} strokeWidth={strokeWidth} />;
    case 'package':
      return <Package className={className} strokeWidth={strokeWidth} />;
    case 'music':
      return <Music2 className={className} strokeWidth={strokeWidth} />;
    case 'palette':
      return <Palette className={className} strokeWidth={strokeWidth} />;
    case 'sliders':
      return <Sliders className={className} strokeWidth={strokeWidth} />;
    case 'user':
      return <UserCircle2 className={className} strokeWidth={strokeWidth} />;
    case 'notebook':
      return <NotebookPen className={className} strokeWidth={strokeWidth} />;
    case 'calculator':
      return <Calculator className={className} strokeWidth={strokeWidth} />;
    case 'clock':
      return <Clock className={className} strokeWidth={strokeWidth} />;
    case 'camera':
      return <Camera className={className} strokeWidth={strokeWidth} />;
    case 'folder':
      return <FolderOpen className={className} strokeWidth={strokeWidth} />;
    case 'settings':
      return <Settings className={className} strokeWidth={strokeWidth} />;
    case 'sparkles':
      return <Sparkles className={className} strokeWidth={strokeWidth} />;
    case 'compass':
      return <Compass className={className} strokeWidth={strokeWidth} />;
    case 'check':
      return <CheckCircle2 className={className} strokeWidth={strokeWidth} />;
    case 'box':
    case 'boxes':
    case 'packager':
      return <Box className={className} strokeWidth={strokeWidth} />;
    default:
      return <Box className={className} strokeWidth={strokeWidth} />;
  }
}
