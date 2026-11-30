/*
 * Copyright 2026 Ocuco Ltd
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import React, { useEffect, useRef } from 'react';
import type {
  PluginProps,
  PluginContext,
  ScreenContext,
  PluginSettings,
  ImagingProps,
  ModalEventDetail,
  TokenRequestDetail,
  TokenRequestResponse,
} from '@acuitas/shared';

interface RemoteProps extends PluginProps {
  [key: string]: any;
}

// Define the web component interface
interface ImagingWidgetElement extends HTMLElement {
  id: string;
  name: string;
  context: PluginContext;
  screen: ScreenContext;
  settings: PluginSettings;
  imaging: ImagingProps;
  additionalProps: Record<string, any>;
  isModalOpen?: boolean;
  onOpenModal: (detail: ModalEventDetail) => void;
  onCloseModal: (detail: ModalEventDetail) => void;
  onRequestToken: (detail: TokenRequestDetail) => Promise<TokenRequestResponse>;
  onRequestRefresh?: () => void;
}

// React wrapper component for the federated web component
export const ImagingWebComponentWrapper: React.FC<RemoteProps> = props => {
  const ref = useRef<ImagingWidgetElement>(null);

  useEffect(() => {
    const webComponent = ref.current;
    if (!webComponent) return;

    // Set plugin properties from props
    if (props.id) webComponent.id = props.id;
    if (props.name) webComponent.name = props.name;
    if (props.context) webComponent.context = props.context;
    if (props.screen) webComponent.screen = props.screen;
    if (props.settings) webComponent.settings = props.settings;
    if (props.imaging) webComponent.imaging = props.imaging;
    if (props.onOpenModal) webComponent.onOpenModal = props.onOpenModal;
    if (props.onCloseModal) webComponent.onCloseModal = props.onCloseModal;
    if (props.onRequestToken) webComponent.onRequestToken = props.onRequestToken;
    if (props.onRequestRefresh) webComponent.onRequestRefresh = props.onRequestRefresh;

    webComponent.isModalOpen = props.isModalOpen;

    // Set additional props
    const {
      id,
      name,
      context,
      screen,
      settings,
      imaging,
      onOpenModal,
      onCloseModal,
      onRequestToken,
      onRequestRefresh,
      isModalOpen,
      elementTag,
      ...additionalProps
    } = props;

    if (Object.keys(additionalProps).length > 0) {
      webComponent.additionalProps = additionalProps;
    }
  }, [props]);

  return React.createElement(props.elementTag || 'imaging-widget', { ref });
};

export default ImagingWebComponentWrapper;
