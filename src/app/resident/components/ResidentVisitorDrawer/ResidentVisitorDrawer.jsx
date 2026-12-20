import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  Button,
  Initials,
} from '@/global/components';
import { MessageSquare, Phone } from 'lucide-react';
import './ResidentVisitorDrawer.css';

export function ResidentVisitorDrawer({ selectedSubscription, closeDrawer, handleChatClick, handleCallClick }) {
  return (
    <Drawer open={!!selectedSubscription} onOpenChange={(open) => !open && closeDrawer()}>
        <DrawerContent className="resident-visitor-drawer-drawercontent">
          <DrawerHeader className="resident-visitor-drawer-drawerheader">
            <div className="resident-visitor-drawer-row">
              <Initials name={selectedSubscription?.visitorName} className="resident-visitor-drawer-size-initials" />
              <div className="resident-visitor-drawer-panel">
                <DrawerTitle className="resident-visitor-drawer-drawertitle">{selectedSubscription?.visitorName}</DrawerTitle>
                <DrawerDescription>{selectedSubscription?.serviceType}</DrawerDescription>
              </div>
              <div className="resident-visitor-drawer-row-2">
                <button
                  className="resident-visitor-drawer-button"
                  onClick={handleChatClick}
                >
                  <MessageSquare className="resident-visitor-drawer-size-messagesquare" />
                </button>
                <button
                  className="resident-visitor-drawer-button-2"
                  onClick={handleCallClick}
                >
                  <Phone className="resident-visitor-drawer-size-messagesquare" />
                </button>
              </div>
            </div>
          </DrawerHeader>
          <div className="resident-visitor-drawer-panel-2">
            <div className="resident-visitor-drawer-panel-3">
              <p>
                Schedule: <span className="resident-visitor-drawer-label">{selectedSubscription?.schedule}</span>
              </p>
              <p>
                Service Time:{' '}
                <span className="resident-visitor-drawer-label">
                  {selectedSubscription?.visitTime} – {selectedSubscription?.visitEndTime}
                </span>
              </p>
              <p>
                Address: <span className="resident-visitor-drawer-label">{selectedSubscription?.residentAddress}</span>
              </p>
            </div>
          </div>
          <DrawerFooter className="resident-visitor-drawer-drawerfooter">
            <Button variant="outline" onClick={closeDrawer}>
              Close
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
  );
}
