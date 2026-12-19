import json
from pypinyin import lazy_pinyin,Style
def read(n):return json.load(open('catalog/'+n+'.json'))
def save(n,x):open('catalog/'+n+'.json','w').write(json.dumps(x,indent=2,ensure_ascii=False)+'\n')
def py(z):
 p=' '.join(lazy_pinyin(z,style=Style.TONE))
 return p.replace('xià zài','xià zǎi').replace('biàn dé','biàn de').replace('hé tóng','hé tong')
u,e,n=[read(i)[:120] for i in ('units','examples','notes')]
pics=read('pictures')
pics['lessons']=pics['lessons'][:120]
for row in open('lessons.txt'):
 t,pic,z,v,note,a,b,c,d=row.strip().split('|')
 u.append(dict(z=z,v=v,t=t,p=py(z)))
 e.append([dict(z=x,p=py(x),v=y) for x,y in [(a,b),(c,d)]])
 pics['lessons'].append(pic)
 n.append(note)
print(len(u))
s=read('scenes')[:4]+[
 dict(title='Báo cáo khảo sát',talk='调查结果出来了吗？数据已经整理好了，不过还有两份记录需要核对。那我们明天再提交报告吧。',meaning='Đã có kết quả khảo sát chưa? Dữ liệu đã sắp xếp xong, nhưng còn hai bản ghi cần đối chiếu. Vậy ngày mai chúng ta hãy nộp báo cáo.',listen='Vì sao họ hoãn nộp báo cáo?',opts=['Cần đối chiếu hai bản ghi','Chưa bắt đầu khảo sát','Thiếu nhân viên','Đã mất dữ liệu'],text='为了了解读者的需求，图书馆在网上进行了一次调查。大部分读者希望周末能多看一会儿书。于是，图书馆决定从下个月起，每周六和周日推迟两个小时关门，工作日的开放时间保持不变。',read='Thư viện sẽ thay đổi thế nào từ tháng sau?',answers=['Cuối tuần đóng cửa muộn hơn hai giờ','Mở sớm hơn trong tuần','Đóng cửa vào Chủ nhật','Chỉ mở cửa vào cuối tuần'],vi='Thư viện khảo sát trực tuyến để tìm hiểu nhu cầu bạn đọc. Đa số muốn có thêm thời gian đọc vào cuối tuần. Từ tháng sau thư viện sẽ đóng cửa muộn hơn hai giờ vào thứ Bảy và Chủ nhật, các ngày làm việc giữ nguyên giờ.',say='你会怎样利用调查结果改善服务？',prompt='Mô tả một khảo sát và đề xuất cách cải thiện dịch vụ dựa trên kết quả.',sample='根据调查结果，许多上班族只有周末才有时间读书。因此，我建议延长周末的开放时间，并增加阅览室的座位。',min=30),
 dict(title='Thương lượng hợp tác',talk='对方接受我们的方案了吗？他们赞同分阶段实施，但希望先明确双方的职责。那就把分工写进协议里吧。',meaning='Đối tác chấp thuận phương án chưa? Họ đồng ý thực hiện theo giai đoạn nhưng muốn làm rõ trách nhiệm hai bên trước. Vậy đưa phần phân công vào thỏa thuận đi.',listen='Họ dự định bổ sung điều gì vào thỏa thuận?',opts=['Phân công trách nhiệm','Ngày ký kết','Mức phạt','Địa điểm họp'],text='两家企业原本打算一次性投入全部资金。然而，市场需求尚不明朗，贸然扩大生产规模可能造成资源浪费。经过反复协商，双方决定先在三个城市试销，再根据实际反馈调整后续的投资计划。',read='Động cơ chính của việc bán thử là gì?',answers=['Giảm rủi ro khi nhu cầu chưa rõ','Đáp ứng đơn hàng tăng mạnh','Chấm dứt hợp tác','Thu hồi toàn bộ vốn ngay'],vi='Hai công ty định đầu tư toàn bộ vốn một lần. Tuy nhiên nhu cầu thị trường chưa rõ, vội mở rộng sản xuất có thể gây lãng phí. Sau nhiều lần thương lượng, hai bên quyết định bán thử ở ba thành phố rồi điều chỉnh kế hoạch đầu tư theo phản hồi thực tế.',say='你认为企业应该如何在创新与风险之间取得平衡？',prompt='Trình bày quan điểm về cân bằng giữa đổi mới và rủi ro. Đưa ví dụ và kết luận.',sample='我认为企业应当鼓励创新，同时设立明确的评估标准。例如，新产品可以先在小范围内试销，待市场反馈趋于稳定后再扩大生产规模，从而降低投资风险。',min=40)]
for key,val in zip(['units','examples','notes','pictures','scenes'],[u,e,n,pics,s]):save(key,val)